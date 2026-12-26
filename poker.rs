//! Shared poker rules. Each WebAssembly instance is synchronous and isolated.
//! Money crosses the JS boundary as integer cents (i64 / BigInt).
use std::cell::Cell;

// One card is rank * 4 + suit. Up to five cards fit in a 30-bit argument.
fn unpack<const N: usize>(mut code: u32) -> [u8; N] {
    std::array::from_fn(|_| {
        let card = (code & 63) as u8;
        code >>= 6;
        card
    })
}

// Category followed by five four-bit tiebreakers. Larger always wins.
fn five(cards: [u8; 5]) -> u32 {
    let (mut once, mut twice, mut thrice, mut four) = (0u32, 0, 0, 0);
    let mut flush = true;
    for c in cards {
        let bit = 1 << (2 + c / 4);
        four |= thrice & bit;
        thrice |= twice & bit;
        twice |= once & bit;
        once |= bit;
        flush &= c % 4 == cards[0] % 4;
    }
    let top = |mask: u32| 31 - mask.leading_zeros();
    let high = top(once);
    let straight = if once == 0x403c {
        5
    } else if high >= 6 && once == 31 << (high - 4) {
        high
    } else {
        0
    };
    if straight > 0 {
        return ((if flush { 8 } else { 4 }) << 20) | (straight << 16);
    }
    let mut kickers = once ^ twice;
    let (kind, main, other) = if four != 0 {
        (7, top(four), 0)
    } else if thrice != 0 {
        if twice == thrice {
            (3, top(thrice), 0)
        } else {
            (6, top(thrice), top(twice ^ thrice))
        }
    } else if twice.count_ones() == 2 {
        (2, top(twice), twice.trailing_zeros())
    } else if twice != 0 {
        (1, top(twice), 0)
    } else {
        (if flush { 5 } else { 0 }, 0, 0)
    };
    let mut score = (kind << 20) | (main << 16) | (other << 12);
    let mut shift: u32 = if other > 0 {
        8
    } else if main > 0 {
        12
    } else {
        16
    };
    while kickers != 0 {
        let rank = top(kickers);
        score |= rank << shift;
        kickers ^= 1 << rank;
        shift = shift.saturating_sub(4);
    }
    score
}

fn best(h: &[u8; 4], b: &[u8; 5], width: usize) -> u32 {
    // Omaha must take two from hand and three from the board. Hold'em
    // additionally allows playing the board or using one hole card.
    let mut score = 0;
    if width == 2 {
        score = five(*b);
        for c in &h[..2] {
            for i in 0..5 {
                let mut row = *b;
                row[i] = *c;
                score = score.max(five(row));
            }
        }
    }
    for a in 0..width {
        for d in a + 1..width {
            for i in 0..3 {
                for j in i + 1..4 {
                    for k in j + 1..5 {
                        score = score.max(five([h[a], h[d], b[i], b[j], b[k]]));
                    }
                }
            }
        }
    }
    score
}

#[no_mangle]
pub extern "C" fn evaluate(hand: u32, board: u32, width: usize) -> u32 {
    best(&unpack(hand), &unpack(board), width)
}

thread_local! {
    static QUOTE: Cell<[u64; 9]> = const { Cell::new([0; 9]) };
}

// All bet targets are street totals. A short all-in may cost less than
// the minimum raise but cannot by itself reopen the betting.
#[no_mangle]
pub extern "C" fn quote(
    stack: u64,
    bet: u64,
    price: u64,
    step: u64,
    pot: u64,
    acted: i64,
    opponent_max: u64,
    plo: bool,
    target: u64,
) -> bool {
    let call = price.saturating_sub(bet);
    let after = pot + call;
    let mut max = stack + bet;
    if plo {
        max = max.min(price + after);
    }
    let min = max.min(price + step);
    let reopen = acted < 0 || price.saturating_sub(acted as u64) >= step;
    let raise = reopen && max > price && opponent_max > price;
    let size = |quarters: u64| (price + (after * quarters + 2u64) / 4u64).clamp(min, max);
    QUOTE.with(|q| {
        q.set([
            stack.min(call),
            min,
            max,
            raise as u64,
            size(2u64),
            size(3u64),
            size(4u64),
            target.saturating_sub(bet),
            step.max(target.saturating_sub(price)),
        ])
    });
    raise && target >= min && target <= max
}
#[no_mangle]
pub extern "C" fn quoted(i: usize) -> u64 {
    QUOTE.with(|q| q.get()[i])
}

#[no_mangle]
pub extern "C" fn payment(stack: u64, requested: u64) -> u64 {
    stack.min(requested)
}

#[derive(Copy, Clone, Default)]
struct Seat {
    paid: u64,
    rank: [u32; 2],
    award: [u64; 2],
    refund: u64,
}
thread_local! {
    static TABLE: Cell<[Seat;8]> = Cell::new([Seat::default();8]);
}

// The server supplies all eight positions in clockwise order after the dealer.
// Rank zero means ineligible. Rank one is used when everyone else folded.
#[no_mangle]
pub extern "C" fn seat(i: usize, paid: u64, a: u32, b: u32) {
    TABLE.with(|t| {
        let mut row = t.get();
        row[i] = Seat {
            paid,
            rank: [a, b],
            ..Seat::default()
        };
        t.set(row);
    });
}

#[no_mangle]
pub extern "C" fn settle(boards: usize) {
    TABLE.with(|t| {
        let mut row = t.get();
        let mut prev = 0;
        while let Some(level) = row.iter().map(|s| s.paid).filter(|&n| n > prev).min() {
            let count = row.iter().filter(|s| s.paid >= level).count() as u64;
            let layer = level - prev;
            prev = level;
            if count == 1 || !row.iter().any(|s| s.paid >= level && s.rank[0] != 0) {
                for s in &mut row {
                    if s.paid >= level {
                        s.refund += layer;
                    }
                }
                continue;
            }
            let amount = layer * count;
            for b in 0..boards {
                let part = amount / boards as u64 + u64::from((b as u64) < amount % boards as u64);
                let high = row
                    .iter()
                    .filter(|s| s.paid >= level)
                    .map(|s| s.rank[b])
                    .max()
                    .unwrap();
                let wins = |s: &Seat| s.paid >= level && s.rank[b] == high;
                let n = row.iter().filter(|s| wins(s)).count() as u64;
                let mut odd = part % n;
                for s in row.iter_mut().filter(|s| wins(s)) {
                    s.award[b] += part / n + u64::from(odd > 0);
                    odd = odd.saturating_sub(1);
                }
            }
        }
        t.set(row);
    });
}
#[no_mangle]
pub extern "C" fn payout(i: usize, b: usize) -> u64 {
    TABLE.with(|t| {
        let s = t.get()[i];
        if b == 2 {
            s.refund
        } else {
            s.award[b]
        }
    })
}

// Estimates only. This local generator never participates in a real deal.
struct Samples(u32);
impl Samples {
    fn index(&mut self, n: usize) -> usize {
        loop {
            self.0 ^= self.0 << 13;
            self.0 ^= self.0 >> 17;
            self.0 ^= self.0 << 5;
            if self.0 <= u32::MAX - u32::MAX % n as u32 {
                return ((self.0 - 1) as usize) % n;
            }
        }
    }
}

thread_local! {
    static RESULTS: Cell<[f64;6]> = const { Cell::new([0.0;6]) };
    static EXPOSED: Cell<[[u8; 4]; 7]> = const { Cell::new([[0; 4]; 7]) };
}
#[no_mangle]
pub extern "C" fn opponent(index: usize, hand: u32) {
    EXPOSED.with(|hands| {
        let mut cards = hands.get();
        cards[index] = unpack(hand);
        hands.set(cards);
    });
}
#[no_mangle]
pub extern "C" fn simulate(
    hand: u32,
    first: u32,
    second: u32,
    width: usize,
    street: usize,
    players: usize,
    trials: u32,
    seed: u32,
) -> bool {
    if !matches!(width, 2 | 4)
        || !(matches!(street, 3..=5) || (street == 0 && width == 2))
        || !(2..=8).contains(&players)
        || !(1..=50000).contains(&trials)
    {
        return false;
    }
    let boards = width / 2;
    let hero: [u8; 4] = unpack(hand);
    let exposed = EXPOSED.with(|hands| hands.replace([[0; 4]; 7]));
    let others = &exposed[..players - 1];
    let mut rows: [[u8; 5]; 2] = [unpack(first), unpack(second)];
    let mut known = 0u64;
    for &card in hero[..width]
        .iter()
        .chain(others.iter().flat_map(|h| h[..width].iter()))
        .chain(rows[..boards].iter().flat_map(|b| b[..street].iter()))
    {
        if card >= 52 || known & (1u64 << card) != 0 {
            return false;
        }
        known |= 1u64 << card;
    }
    let mut deck = [0u8; 52];
    let mut left = 0;
    for i in 0..52 {
        if known & (1u64 << i) == 0 {
            deck[left] = i;
            left += 1;
        }
    }
    let mut samples = Samples(seed.max(1));
    let mut sums = [0.0; 6];
    // Enumerate up to two remaining cards, including both PLO rivers.
    // For larger runouts sample without replacement across both boards.
    let missing = boards * (5 - street);
    let count = match missing {
        0 => 1,
        1 => left,
        2 => left * (left - 1),
        _ => trials as usize,
    };
    for trial in 0..count {
        let mut cursor = 0;
        let mut draw = || {
            if missing <= 2 {
                let first = trial % left;
                let second = trial / left;
                cursor += 1;
                return deck[if cursor == 1 {
                    first
                } else {
                    second + usize::from(second >= first)
                }];
            }
            let j = cursor + samples.index(left - cursor);
            deck.swap(cursor, j);
            cursor += 1;
            deck[cursor - 1]
        };
        for row in &mut rows[..boards] {
            for c in &mut row[street..] {
                *c = draw();
            }
        }
        let mut share = 0.0;
        for b in 0..boards {
            let score = best(&hero, &rows[b], width);
            let mut tied = 1;
            for opp in others {
                let rank = best(opp, &rows[b], width);
                if rank > score {
                    tied = 0;
                    break;
                }
                if rank == score {
                    tied += 1;
                }
            }
            if tied == 1 {
                sums[b] += 1.0;
            }
            if tied > 1 {
                sums[2 + b] += 1.0;
            }
            if tied > 0 {
                share += 1.0 / (tied * boards) as f64;
            }
        }
        sums[4] += share;
        if share == 1.0 {
            sums[5] += 1.0;
        }
    }
    RESULTS.with(|r| r.set(sums.map(|v| v / count as f64)));
    true
}
#[no_mangle]
pub extern "C" fn probability(i: usize) -> f64 {
    RESULTS.with(|r| r.get()[i])
}
