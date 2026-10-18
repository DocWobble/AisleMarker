"""Private full-response capture before normalization; never a client output model."""

import re
import time


def redact(value, secrets):
    if isinstance(value, dict):
        return {
            k: redact(v, secrets)
            for k, v in value.items()
            if k.casefold()
            not in {
                "api_key",
                "access_token",
                "refresh_token",
                "client_secret",
                "client_id",
                "authorization",
                "cookie",
                "set-cookie",
            }
        }
    if isinstance(value, list):
        return [redact(v, secrets) for v in value]
    if isinstance(value, str):
        for secret in secrets:
            if secret:
                value = value.replace(secret, "[redacted]")
        return re.sub(
            r"([?&](?:api_key|access_token|client_secret)=)[^&\s]+",
            r"\1[redacted]",
            value,
            flags=re.IGNORECASE,
        )
    return value


def capture(store, settings, provider, operation, parameters, response, extra_secrets=()):
    if store is None:
        return None
    secrets = [
        settings.serpapi_api_key.get_secret_value(),
        settings.creators_client_id.get_secret_value(),
        settings.creators_client_secret.get_secret_value(),
        *extra_secrets,
    ]
    try:
        payload = response.json()
    except ValueError:
        payload = {"unparsed_body": response.text}
    return store.save_snapshot(
        provider,
        operation,
        redact(parameters, secrets),
        redact(payload, secrets),
        response.status_code,
        response.headers.get("content-type", ""),
        time.time() + settings.content_ttl_seconds,
    )
