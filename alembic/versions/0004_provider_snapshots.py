"""Private expiring provider response snapshots."""

import sqlalchemy as sa

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "provider_snapshots",
        sa.Column("id", sa.String(32), primary_key=True),
        sa.Column("provider", sa.String(32), nullable=False),
        sa.Column("operation", sa.String(32), nullable=False),
        sa.Column("parameters", sa.JSON(), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("http_status", sa.Integer(), nullable=False),
        sa.Column("content_type", sa.String(200), nullable=False),
        sa.Column("created_at", sa.String(40), nullable=False),
        sa.Column("expires", sa.Float(), nullable=False),
    )
    op.create_index("ix_provider_snapshots_expires", "provider_snapshots", ["expires"])
    op.add_column("content_cache", sa.Column("snapshot_id", sa.String(32), nullable=True))


def downgrade():
    op.drop_column("content_cache", "snapshot_id")
    op.drop_index("ix_provider_snapshots_expires", "provider_snapshots")
    op.drop_table("provider_snapshots")
