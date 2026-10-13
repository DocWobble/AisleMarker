"""Initial durable searches, ephemeral content, telemetry and quota ledger."""

import sqlalchemy as sa

from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "searches",
        sa.Column("id", sa.String(24), primary_key=True),
        sa.Column("request", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.String(40), nullable=False),
        sa.Column("provider", sa.String(32), nullable=False),
        sa.Column("cache_key", sa.String(64), nullable=False),
        sa.Column("ranked", sa.JSON(), nullable=False),
        sa.Column("outcome", sa.String(32), nullable=False),
        sa.Column("content_expires", sa.Float(), nullable=False),
    )
    op.create_table(
        "content_cache",
        sa.Column("key", sa.String(64), primary_key=True),
        sa.Column("provider", sa.String(32), nullable=False),
        sa.Column("products", sa.JSON(), nullable=False),
        sa.Column("expires", sa.Float(), nullable=False),
    )
    op.create_table(
        "cache_leases",
        sa.Column("key", sa.String(64), primary_key=True),
        sa.Column("token", sa.String(32), nullable=False),
        sa.Column("expires", sa.Float(), nullable=False),
    )
    op.create_table(
        "events",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("name", sa.String(64), nullable=False, index=True),
        sa.Column("search_id", sa.String(24), index=True),
        sa.Column("provider", sa.String(32)),
        sa.Column("created_at", sa.Float(), nullable=False, index=True),
        sa.Column("trend", sa.String(100)),
    )
    op.create_table(
        "provider_reservations",
        sa.Column("id", sa.String(32), primary_key=True),
        sa.Column("provider", sa.String(32), nullable=False, index=True),
        sa.Column("created_at", sa.String(40), nullable=False, index=True),
        sa.Column("state", sa.String(24), nullable=False),
        sa.Column("operation", sa.String(24), nullable=False),
    )
    op.create_table(
        "transaction_lock",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("version", sa.Integer(), nullable=False),
    )
    op.execute(sa.text("INSERT INTO transaction_lock (id, version) VALUES (1, 0)"))


def downgrade():
    for name in [
        "events",
        "provider_reservations",
        "content_cache",
        "cache_leases",
        "searches",
        "transaction_lock",
    ]:
        op.drop_table(name)
