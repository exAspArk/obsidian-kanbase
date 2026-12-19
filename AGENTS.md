# Instructions for coding agents

## Keep personal information out of this public fork

Keep vault paths, personal filesystem paths, identifying details, credentials,
and private data out of tracked files, tests, screenshots, and commit messages.
Use an ignored local `.env` for machine-specific configuration and generic
placeholders in the tracked `.env.example`. Review staged changes before
committing.

## Vault-scanning APIs require explicit consent

Never call APIs that enumerate the whole vault (`vault.getFiles()`,
`vault.getMarkdownFiles()`, iterating `metadataCache` for every file, etc.)
without first asking the user and getting explicit approval. Obsidian's
plugin store flags these as a "Vault Enumeration" capability, so they must be
a deliberate, justified tradeoff — not an implementation convenience.

