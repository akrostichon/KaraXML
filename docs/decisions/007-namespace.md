# ADR 007 — KaraXML draft namespace

## Status and date

Proposed in issue #24 before the first parser release.

## Context and constraints

The project name changed to KaraXML while 0.1 was still a draft. The
geographic acronym caused confusion in schema names and documentation.

## Options considered

Keeping the previous namespace would preserve drafts but carry the naming
conflict forward. Accepting both would require two schema targets and
permanent alias handling across validators.

## Decision and rationale

Use the exact case of the new repository URL as the sole namespace
identifier. Freeze the string independently of hosting. Keep the file suffix
and companion naming unchanged. Name the schema kara.xsd and the private
workspace @karaxml/core.

## Compatibility, maintenance and reversal cost

Follow the [draft migration](../../spec/0.1/README.md#migrating-earlier-draft-files).
Existing fixtures change only their namespace. Any further change would
require coordinated schema, document and parser migration.
