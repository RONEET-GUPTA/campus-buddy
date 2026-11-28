import assert from 'node:assert/strict';
import test from 'node:test';
import {calculateAttendanceSummary} from '../server/lib/attendance';
import {evaluateLostFoundClaim} from '../server/lib/matching';

test('Attendance 8/16 requires 16 consecutive classes to reach 75%', () => {
  const res = calculateAttendanceSummary(8, 16);
  assert.equal(res.percentage, 50);
  assert.equal(res.status, 'below_threshold');
  assert.equal(res.classesNeededFor75, 16);
  assert.equal(res.safeToSkip, 0);
});

test('Attendance 15/20 is exactly 75% with 0 skip buffer', () => {
  const res = calculateAttendanceSummary(15, 20);
  assert.equal(res.percentage, 75);
  assert.equal(res.status, 'on_track');
  assert.equal(res.classesNeededFor75, 0);
  assert.equal(res.safeToSkip, 0);
});

test('Attendance 18/20 calculates safe-to-skip buffer accurately', () => {
  const res = calculateAttendanceSummary(18, 20);
  assert.equal(res.percentage, 90);
  assert.equal(res.status, 'on_track');
  assert.equal(res.safeToSkip, 4);
});

test('Lost & Found rejects vague claim like "brown wallet, it\'s mine"', () => {
  const res = evaluateLostFoundClaim({
    itemTitle: 'Leather Wallet',
    itemCategory: 'Accessories',
    itemLocation: 'Science Hall Lobby',
    hiddenTraits: 'Fossil brand, blue metro transit card inside, tiny sticker of Saturn',
    claimDescription: "brown wallet, it's mine",
  });
  assert.equal(res.decision, 'rejected');
});

test('Lost & Found rejects short generic descriptions', () => {
  const res = evaluateLostFoundClaim({
    itemTitle: 'Black Backpack',
    itemCategory: 'Bags',
    itemLocation: 'Library 2F',
    hiddenTraits: 'JanSport zipper tear, red keychain carabiner, graphing calculator',
    claimDescription: 'my black bag',
  });
  assert.equal(res.decision, 'rejected');
});

test('Lost & Found matches genuine detailed claim describing private traits', () => {
  const res = evaluateLostFoundClaim({
    itemTitle: 'Leather Wallet',
    itemCategory: 'Accessories',
    itemLocation: 'Science Hall Lobby',
    hiddenTraits: 'Fossil brand, blue metro transit card inside, tiny sticker of Saturn',
    claimDescription:
      'It is a Fossil leather wallet with a blue metro transit card and a Saturn sticker inside.',
  });
  assert.equal(res.decision, 'matched');
  assert.ok(res.score >= 65);
  assert.ok(res.matchedTerms.includes('fossil'));
  assert.ok(res.matchedTerms.includes('saturn'));
});
