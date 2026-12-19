SYNC_ENV_FILE = $(if $(VAULT),,$(if $(wildcard .env),--env-file .env))

.PHONY: install build sync

install:
	devbox install
	devbox run -- pnpm import
	devbox run -- pnpm install --frozen-lockfile --ignore-scripts

build:
	devbox run -- pnpm run build

sync: build
	devbox run $(SYNC_ENV_FILE) -- sh scripts/sync-vault.sh
