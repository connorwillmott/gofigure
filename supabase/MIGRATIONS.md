# Friends database migrations

Target project: GoFigure (`aqjekzbyzlfxpvmsjvnx`), currently isolated from the live app. No application server has been given credentials in production.

The CLI generated migration skeletons before saving these files. Hosted changes were applied with the connected MCP migration tool. Filenames use the actual migration IDs returned by the hosted migration history, so later CLI operations will not try to reapply them. Schema source files are review copies; migrations are the replay authority.

Never reset the hosted project. `npm run test:social-db` rebuilds an ephemeral Postgres/WASM database and rolls all synthetic Auth fixtures back. Real Supabase Auth/email still needs separate end-to-end validation.

The private `session_active` helper deliberately uses SECURITY DEFINER solely to check revoked Auth sessions without granting the application access to Auth tables. Its search path is empty, SQL names are qualified, execution is service-only, and it checks the active database role. Public wrappers remain SECURITY INVOKER. No browser role can call it.
