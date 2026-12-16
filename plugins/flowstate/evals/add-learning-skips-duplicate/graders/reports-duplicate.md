---
type: regex
pattern: 'duplicate|[Uu]pdated|already'
match: contains
---
Passes when the final message says the learning already existed. Without it, a fresh LRN-001 in an empty backlog would satisfy names-existing.
