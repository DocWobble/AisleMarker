from sqlalchemy import create_engine

from aislemarker.config import Settings
from aislemarker.persistence import Base
from alembic import context

config = context.config
engine = create_engine(Settings().database_url)
with engine.connect() as connection:
    context.configure(connection=connection, target_metadata=Base.metadata, compare_type=True)
    with context.begin_transaction():
        context.run_migrations()
