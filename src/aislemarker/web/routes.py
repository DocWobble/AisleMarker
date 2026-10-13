import re
from pathlib import Path

from fastapi import HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse, PlainTextResponse, Response
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.exc import SQLAlchemyError

from aislemarker.schemas import ProductSearchRequest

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
        return render(request, "home.html", trends=app.state.store.trends(app.state.settings.trend_min_count))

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
                    "Searches create public, shareable results pages. Anyone with the link can read the search "
                    "parameters. Do not enter names, addresses, private or sensitive information."
                ),
                (
                    "Search terms and constraints are sent to the configured catalog provider. "
                    "We retain search parameters and ordered product identifiers so permalinks continue to resolve. "
                    "Provider content expires within 24 hours or sooner. Operational events expire after "
                    f"{app.state.settings.event_retention_days} days. No shopper account, tracking cookies, "
                    "persistent visitor identifier, or conversation transcript is collected."
                ),
                (
                    "IP addresses are used in memory for short-lived abuse prevention. Infrastructure providers "
                    "may keep security logs under their own policies. Amazon receives your browser request and "
                    "website origin when you deliberately follow a product link."
                ),
                (
                    "We collect aggregate search, page-view and link-click events. Public trends use a closed "
                    "list of generic product categories and a minimum activity threshold. Clicks do not prove sales."
                ),
                (
                    "Contact support with a results URL to request deletion. Operators remove the record, linked "
                    "events and orphaned content. Backups expire after 30 days."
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
                "For search problems or deletion requests, include the AisleMarker results-page URL.",
                "Purchase and order problems must be handled through Amazon.",
            ],
            support=True,
        )
