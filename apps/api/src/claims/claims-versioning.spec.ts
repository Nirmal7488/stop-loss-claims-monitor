describe('Claim Versioning Rules (Phase 2)', () => {
  it.todo('replaces earlier claim version when a higher version number arrives');
  it.todo('sets effective amount to $0.00 when status is REVERSED or VOIDED');
  it.todo('ignores older claim version arriving after a newer version');
  it.todo('treats identical version with identical values as an idempotent no-op');
  it.todo('records a failed row error when identical version arrives with different values');
});

