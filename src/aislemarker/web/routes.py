import re
from pathlib import Path

from fastapi import HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse, PlainTextResponse, Response
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.exc import SQLAlchemyError

from aislemarker.schemas import ProductSearchRequest
from aislemarker.telemetry import top_groups

ROOT = Path(__file__).parent
TEMPLATES = Jinja2Templates(directory=ROOT / "templates")


class ClickEvent(BaseModel):
    model_config = ConfigDict(extra="forbid")
    search_id: str = Field(pattern=r"^[A-Za-z0-9_-]{12}$")
    asin: str = Field(pattern=r"^[A-Z0-9]{10}$")


def register_routes(app):
    app.mount("/static", StaticFiles(directory=ROOT / "static"), name="static")

    def render(request, template, **context):
        return TEMPLATES.TemplateResponse(
            request=request, name=template, context={"settings": app.state.settings, **context}
        )

    @app.get("/", response_class=HTMLResponse)
    def home(request: Request):
        return render(
            request,
            "home.html",
            top_groups=top_groups(app.state.store.trends(app.state.settings.trend_min_count, limit=100)),
        )

    @app.get("/about", response_class=HTMLResponse)
    def about(request: Request):
        return render(
            request,
            "policy.html",
            title="About AisleMarker",
            paragraphs=[
                "The shortest route to the right shelf. AisleMarker turns product searches into clear, shareable shortlists.",
                "Search by product, category and requirements. Known sponsored listings are excluded; missing specifications and unknown sponsorship are clearly marked.",
                "Our top lists reflect recent AisleMarker search activity, with a minimum count before a category appears. We never invent popularity figures.",
                "This is a live alpha. Catalog connections and some product data may be unavailable. Amazon handles all purchases; AisleMarker does not place orders or collect payment.",
            ],
        )

    @app.post("/api/search")
    async def search(payload: ProductSearchRequest):
        return await app.state.service.search(payload)

    @app.get("/amzn/{search_id}", response_class=HTMLResponse)
    def results(request: Request, search_id: str):
        if not re.fullmatch(r"[A-Za-z0-9_-]{12}", search_id):
            raise HTTPException(404, "Search not found")
        record = app.state.store.search(search_id)
        if not record:
            raise HTTPException(404, "Search not found")
        app.state.store.event("results_page_viewed", search_id)
        response = render(request, "results.html", **app.state.service.page(record))
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Robots-Tag"] = "noindex, nofollow"
        return response

    @app.post("/api/events", status_code=204)
    def click(payload: ClickEvent):
        record = app.state.store.search(payload.search_id)
        if not record:
            raise HTTPException(404, "Search not found")
        page = app.state.service.page(record)
        if not any(item["asin"] == payload.asin and item["link"] for item in page["items"]):
            raise HTTPException(400, "No displayed Amazon link for that product")
        app.state.store.event("amazon_link_clicked", payload.search_id)
        return Response(status_code=204)

    @app.get("/healthz")
    def health():
        from sqlalchemy import text

        try:
            with app.state.store.engine.connect() as connection:
                connection.execute(text("SELECT version FROM transaction_lock WHERE id = 1")).one()
            database = True
        except SQLAlchemyError:
            database = False
        provider = app.state.service.provider.ready()
        return JSONResponse(
            {
                "status": "ok" if database and provider else "degraded",
                "database": database,
                "catalog_configured": provider,
                "provider": app.state.service.provider.name,
                "live_access": "unverified",
                "data_mode": "fixture" if app.state.service.provider.name == "fixture" else "live",
            },
            status_code=200 if database and provider else 503,
        )

    @app.get("/.well-known/openai-apps-challenge", response_class=PlainTextResponse)
    def challenge():
        if not app.state.settings.openai_apps_challenge:
            raise HTTPException(404, "Verification is not configured")
        return app.state.settings.openai_apps_challenge

    @app.get("/privacy", response_class=HTMLResponse)
    def privacy(request: Request):
        return render(
            request,
            "policy.html",
            title="Privacy",
            paragraphs=[
                (
                    "Catalog tool searches keep temporary private drafts. Explicit publication creates a public "
                    "snapshot of selected products; the website button labelled Search & publish list explicitly "
                    "publishes the returned selection. Anyone with the resulting link can read that snapshot. "
                    "Do not enter names, street addresses, private or sensitive information."
                ),
                (
                    "Search terms, delivery ZIP and requested constraints are sent to SerpApi for Amazon US catalog retrieval. "
                    "The application stops serving product content at its original source deadline, within 24 hours, "
                    "and scheduled cleanup removes expired operational product payloads. Request counters and minimal "
                    "publication metadata remain for budget reconciliation and expiry responses."
                ),
                (
                    "A ChatGPT connection uses anonymous OAuth consent and opaque credentials; no shopper profile, "
                    "Amazon account, payment details or conversation transcript is requested. The website uses an "
                    "essential Secure, HttpOnly, SameSite cookie, lasting at most 24 hours, to protect a temporary "
                    "workspace and safely recognize retries. It is not an advertising or tracking cookie."
                ),
                (
                    "Network addresses are processed for abuse prevention and stored only as keyed short-lived "
                    "rate-limit counters by the application. Hosting providers may process security logs and backups "
                    "under their own policies. The Worker records anonymous daily totals of active list-page views and validated merchant-link clicks. No visitor or product identifiers are stored in these counters. "
                    "The merchant receives your browser request and website origin when you deliberately follow its product link."
                ),
                (
                    "Contact hello@aislemarker.xyz with a results URL for privacy or deletion assistance. "
                    "Do not send workspace credentials or tokens. Infrastructure backup erasure is not represented "
                    "as immediate deletion by this application."
                ),
            ],
        )

    @app.get("/terms", response_class=HTMLResponse)
    def terms(request: Request):
        return render(
            request,
            "policy.html",
            title="Terms",
            paragraphs=[
                "AisleMarker is an independent product discovery service and is not Amazon or sponsored by Amazon.",
                (
                    "Listings and recorded specifications may be incomplete, outdated or inaccurate. Unknown "
                    "requirements are not guarantees. Verify product identity, compatibility, current prices, "
                    "availability and purchase terms on Amazon before buying."
                ),
                (
                    "Amazon handles purchases, payment, fulfillment, returns and qualifying affiliate attribution. "
                    "AisleMarker does not place orders or access shopper accounts."
                ),
                (
                    "Do not abuse the service, automate excessive searches, submit private information or attempt "
                    "to bypass limits. Access can be throttled or suspended. This service is provided as available."
                ),
            ],
        )

    @app.get("/support", response_class=HTMLResponse)
    def support(request: Request):
        return render(
            request,
            "policy.html",
            title="Support",
            paragraphs=[
                "Publisher contact: William O’Brien, hello@aislemarker.xyz (United States).",
                "For search problems or deletion requests, include the AisleMarker results-page URL.",
                "Purchase and order problems must be handled through Amazon.",
            ],
            support=True,
        )
