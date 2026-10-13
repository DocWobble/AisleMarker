"""Short-lived error caching prevents duplicate outage spending."""

import sqlalchemy as sa

from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "content_cache", sa.Column("outcome", sa.String(32), nullable=False, server_default="success")
    )


def downgrade():
    op.drop_column("content_cache", "outcome")
