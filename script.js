function HandTotal(cards) {
    var retval = { total: 0, soft: false };
    var hasAces = false;

    for (var i = 0; i < cards.length; i++) {
        retval.total += cards[i];

        // Note if there's an ace
        if (cards[i] == 1) {
            hasAces = true;
        }
    }

    // If there are aces, add 10 to the total (unless it would go over 21)
    // Note that in this case the hand is soft
    if ((retval.total <= 11) && hasAces) {
        retval.total += 10;
        retval.soft = true;
    }

    return retval;
}

function ExtractOptions(options) {
    const playerOptions = {
        hitSoft17: false, surrender: 'none', doubleRange: [0, 21], doubleAfterSplit: false,
        resplitAces: false, offerInsurance: false, numberOfDecks: 6, maxSplitHands: 4,
        count: { system: null, trueCount: null }, strategyComplexity: 'simple'
    };

    // Override defaults where set
    if (options) {
        if (options.hasOwnProperty('hitSoft17')) {
            playerOptions.hitSoft17 = options.hitSoft17;
        }
        if (options.hasOwnProperty('surrender')) {
            playerOptions.surrender = options.surrender;
        }
        if (options.hasOwnProperty('doubleAfterSplit')) {
            playerOptions.doubleAfterSplit = options.doubleAfterSplit;
        }
        if (options.hasOwnProperty('resplitAces')) {
            playerOptions.resplitAces = options.resplitAces;
        }
        if (options.hasOwnProperty('offerInsurance')) {
            playerOptions.offerInsurance = options.offerInsurance;
        }
        if (options.hasOwnProperty('numberOfDecks')) {
            playerOptions.numberOfDecks = options.numberOfDecks;
        }
        if (options.hasOwnProperty('maxSplitHands')) {
            playerOptions.maxSplitHands = options.maxSplitHands;
        }
        if (options.hasOwnProperty('count')) {
            playerOptions.count = options.count;
        }
        if (options.hasOwnProperty('strategyComplexity')) {
            // Note that prior to version 1.1.2, 'basic' was used instead of 'simple'
            playerOptions.strategyComplexity = options.strategyComplexity;
            if (playerOptions.strategyComplexity == 'basic') {
                playerOptions.strategyComplexity = 'simple';
            }
        }

        // Double rules - make sure doubleRange is set as that is all we use here
        if (options.hasOwnProperty('doubleRange')) {
            playerOptions.doubleRange = options.doubleRange;
        }
        else if (options.hasOwnProperty('double')) {
            // Translate to doubleRange
            if (options.double == 'none') {
                playerOptions.doubleRange[0] = 0;
                playerOptions.doubleRange[1] = 0;
            }
            else if (options.double === '10or11') {
                playerOptions.doubleRange[0] = 10;
                playerOptions.doubleRange[1] = 11;
            }
            else if (options.double === '9or10or11') {
                playerOptions.doubleRange[0] = 9;
                playerOptions.doubleRange[1] = 11;
            }
        }
    }

    return playerOptions;
}

//
// Split strategy
//

function ShouldPlayerSplit(playerCards, dealerCard, handValue, handCount, options) {
    var shouldSplit = false;

    // It needs to be a possible action
    if ((playerCards.length != 2) || (handCount == options.maxSplitHands) || (playerCards[0] != playerCards[1])) {
        return false;
    }

    // OK, it's a possibility
    switch (playerCards[0]) {
        case 1:
            // Always split aces
            shouldSplit = true;
            break;
        case 2:
            // Against 4-7, or 2 and 3 if you can double after split; also against a dealer 3 in single deck
            shouldSplit = ((dealerCard > 3) && (dealerCard < 8)) || (((dealerCard == 2) || (dealerCard == 3)) && (options.doubleAfterSplit));
            if ((dealerCard == 3) && (options.numberOfDecks == 1)) {
                shouldSplit = true;
            }
            break;
        case 3:
            // Against 4-7, or 2 and 3 if you can double after split
            // Also in single deck against an 8 if you can double after split
            shouldSplit = ((dealerCard > 3) && (dealerCard < 8)) || (((dealerCard == 2) || (dealerCard == 3)) && (options.doubleAfterSplit));
            if ((dealerCard == 8) && (options.numberOfDecks == 1) && (options.doubleAfterSplit)) {
                shouldSplit = true;
            }
            break;
        case 4:
            // Against 5 or 6, and only if you can double after split
            // Or against a 4 in single deck, if you can double after split
            shouldSplit = ((dealerCard == 5) || (dealerCard == 6) || ((dealerCard == 4) && (options.numberOfDecks == 1))) && (options.doubleAfterSplit);
            break;
        case 6:
            // Split 3-6, or against a 2 if double after split is allowed (for four or more decks, always for one or two decks)
            // Or in single or double deck, against a 7 if double after split is allowed
            shouldSplit = ((dealerCard > 2) && (dealerCard < 7)) ||
                ((dealerCard == 2) && (((options.numberOfDecks >= 4) && options.doubleAfterSplit) || (options.numberOfDecks <= 2)));
            if ((options.numberOfDecks <= 2) && (dealerCard == 7) && options.doubleAfterSplit) {
                shouldSplit = true;
            }
            break;
        case 7:
            // Split on 2-7, and on single or double deck split against an 8 only if you can double after split
            shouldSplit = ((dealerCard > 1) && (dealerCard < 8));
            if ((dealerCard == 8) && (options.numberOfDecks <= 2)) {
                shouldSplit = options.doubleAfterSplit;
            }
            break;
        case 8:
            // The simple rule is always split 8s - there are exceptions where we will surrender instead, which are covered in 
            // the case where the player should surrender.  Check if they should surrender, if not they should split
            shouldSplit = !ShouldPlayerSurrender(playerCards, dealerCard, handValue, handCount, options);
            break;
        case 9:
            // Split against 2-9 except 7
            // An advanced exception - 9s should split against an ace in single deck if dealer has an ace and you can double after split
            // and the dealer hits soft 17 (that's a mouthful!)
            shouldSplit = ((dealerCard > 1) && (dealerCard < 10) && (dealerCard != 7));
            if ((options.strategyComplexity != 'simple') && (dealerCard == 1) && (options.numberOfDecks == 1) && (options.doubleAfterSplit) && options.hitSoft17) {
                shouldSplit = true;
            }
            break;
        case 5:
        case 10:
        default:
            // Don't split 5s or 10s ... or cards I don't know
            break;
    }

    return shouldSplit;
}

//
// Double strategy
//

function ShouldPlayerDouble(playerCards, dealerCard, handValue, handCount, options) {
    var shouldDouble = false;

    // It needs to be a possible action
    if ((playerCards.length != 2) || ((handCount > 1) && !options.doubleAfterSplit)) {
        return false;
    }
    if ((handValue.total < options.doubleRange[0]) || (handValue.total > options.doubleRange[1])) {
        return false;
    }

    // OK, looks like you can double
    if (handValue.soft) {
        // Let's look at the non-ace card to determine what to do (get this by the total)
        switch (handValue.total) {
            case 13:
            case 14:
                // Double against dealer 5 or 6; on single deck you should also double against 4
                // On double deck a soft 14 should double against 4 if the dealer hits soft 17
                shouldDouble = (dealerCard == 5) || (dealerCard == 6);
                if ((dealerCard == 4) && ((options.numberOfDecks == 1) || ((options.numberOfDecks == 2) && (handValue.total == 14) && options.hitSoft17))) {
                    shouldDouble = true;
                }
                break;
            case 15:
            case 16:
                // Double against dealer 4-6
                shouldDouble = (dealerCard >= 4) && (dealerCard <= 6);
                break;
            case 17:
                // Double against 3-6, and against 2 in single deck
                shouldDouble = ((dealerCard >= 3) && (dealerCard <= 6)) || ((dealerCard == 2) && (options.numberOfDecks == 1));
                break;
            case 18:
                // Double against 3-6 - also 2 if the dealer hits soft 17 and there is more than one deck
                shouldDouble = ((dealerCard >= 3) && (dealerCard <= 6)) || ((dealerCard == 2) && options.hitSoft17 && (options.numberOfDecks > 1));
                break;
            case 19:
                // Double against 6 if the dealer hits soft 17, or always in single deck
                shouldDouble = (dealerCard == 6) && (options.hitSoft17 || (options.numberOfDecks == 1));
                break;
            default:
                // Don't double
                break;
        }
    }
    else {
        // Double on 9, 10, or 11 only (8 in single deck)
        switch (handValue.total) {
            case 8:
                // Double 5-6 in single deck
                shouldDouble = ((dealerCard >= 5) && (dealerCard <= 6) && (options.numberOfDecks == 1));
                break;
            case 9:
                // Double 3-6, and 2 in single or double deck
                shouldDouble = ((dealerCard >= 3) && (dealerCard <= 6)) || ((dealerCard == 2) && (options.numberOfDecks <= 2));
                break;
            case 10:
                // Double 2-9
                shouldDouble = (dealerCard >= 2) && (dealerCard <= 9);
                break;
            case 11:
                // Double anything except an ace (and then only if the dealer doesn't hit soft 17 or there are more than two decks)
                shouldDouble = !((dealerCard == 1) && !options.hitSoft17 && (options.numberOfDecks > 2));
                break;
            default:
                break;
        }
    }

    return shouldDouble;
}

// 
// Surrender strategy
//
// This is fairly complex and handles different strategies for early or late surrender
// It also looks at various combinations of player hands for more advanced strategy complexities
//

function ShouldPlayerSurrender(playerCards, dealerCard, handValue, handCount, options) {
    var shouldSurrender = false;

    // You can only surrender on your first two cards, and it has to be an option
    if (((options.surrender != 'early') && (options.surrender != 'late')) || (playerCards.length != 2) || (handCount != 1)) {
        return false;
    }

    // See if there is a special suggestion based on the exact composition of the player's hand
    var exactCompositionSurrender = GetSurrenderOverride(playerCards, dealerCard, handValue, handCount, options);
    if (exactCompositionSurrender != null) {
        return exactCompositionSurrender;
    }

    // Don't surrender a soft hand
    if (handValue.soft) {
        return false;
    }

    if (options.surrender == 'early') {
        if (dealerCard == 1) {
            // Surrender Dealer Ace vs. hard 5-7, hard 12-17, including pair of 3's, 6's, 7's or 8's
            // Also surender against pair of 2's if the dealer hits soft 17
            if (((handValue.total >= 5) && (handValue.total <= 7)) || ((handValue.total >= 12) && (handValue.total <= 17))) {
                shouldSurrender = true;
            }
            if ((playerCards[0] == 2) && (playerCards[1] == 2) && options.hitSoft17) {
                shouldSurrender = true;
            }
        }
        else if (dealerCard == 10) {
            // Surrender dealer 10 against a hard 14-16, including pair of 7's or 8's    
            if ((handValue.total >= 14) && (handValue.total <= 16)) {
                // UNLESS it's a pair of 8's in single deck and double after split is allowed
                // This is an advanced option (for simple, we will "always split 8s")
                if ((playerCards[0] == 8) && (playerCards[1] == 8)) {
                    shouldSurrender = (options.strategyComplexity != 'simple') && (options.numberOfDecks == 1) && (options.doubleAfterSplit);
                }
                else {
                    shouldSurrender = true;
                }
            }
        }
        else if (dealerCard == 9) {
            // Surrender if we have 16, but no including a pair of 8's
            if ((handValue.total == 16) && (playerCards[0] != 8)) {
                shouldSurrender = true;
            }
        }
    }
    // Late surrender against an Ace when dealer hits on soft 17
    else if ((options.hitSoft17) && (dealerCard == 1)) {
        switch (handValue.total) {
            case 14:
                // If looking at advanced, then surrender a pair of 7s in a single deck game only
                shouldSurrender = ((options.strategyComplexity != 'simple') && (options.numberOfDecks == 1) && (playerCards[0] == 7));
                break;
            case 15:
                // Surrender
                shouldSurrender = true;
                break;
            case 16:
                // Surrender unless it's a pair of 8s in a single deck game or a double deck game with no double after split
                // This is an advanced option (simple is "always split 8s")
                shouldSurrender = (playerCards[0] != 8);
                if ((options.strategyComplexity != 'simple') && (playerCards[0] == 8)) {
                    // Surrender pair of 8s if four or more decks or in a double-deck game where double after split isn't allowed
                    if ((options.numberOfDecks >= 4) || ((options.numberOfDecks == 2) && !options.doubleAfterSplit)) {
                        shouldSurrender = true;
                    }
                }
                break;
            case 17:
                // Surrender (that's new by me)
                shouldSurrender = true;
                break;
            default:
                // Don't surender
                break;
        }
    }
    // Late surrender against an Ace, dealer doesn't hit soft 17
    else if (dealerCard == 1) {
        // We only surrender a 16 in this case (not a pair of 8s). 
        shouldSurrender = (handValue.total == 16) && (playerCards[0] != 8);
    }
    // Late surrender against a non-Ace
    else {
        // The simple rule is 15 against 10 if more than one deck, and 16 (non-8s) against 10 always or against 9 if 4 or more decks
        // If looking at advanced, 7s surrender against 10 in single deck 
        if (handValue.total == 14) {
            shouldSurrender = ((options.strategyComplexity != 'simple') && (playerCards[0] == 7) && (dealerCard == 10) && (options.numberOfDecks == 1));
        }
        else if (handValue.total == 15) {
            // Surrender against 10 unless it's a single deck game
            shouldSurrender = ((dealerCard == 10) && (options.numberOfDecks > 1));
        }
        else if (handValue.total == 16) {
            // Surrender against 10 or Ace, and against 9 if there are more than 4 decks
            shouldSurrender = (playerCards[0] != 8) && ((dealerCard == 10) || ((dealerCard == 9) && (options.numberOfDecks >= 4)));
        }
    }

    return shouldSurrender;
}

//
// Stand Strategy
//
// Note that we've already checkd other actions such as double, split, and surrender
// So at this point we're only assessing whether you should stand as opposed to hitting
//

function ShouldPlayerStand(playerCards, dealerCard, handValue, handCount, options) {
    var shouldStand = false;

    if( (playerCards.length == 2) && (playerCards[0] == 7 && playerCards[1] == 7) && (dealerCard == 10) ) {
        return true;
    }


    if (handValue.soft) {
        // Don't stand until you hit 18
        if (handValue.total > 18) {
            shouldStand = true;
        }
        else if (handValue.total == 18) {
            // Stand against dealer 2-8, and against a dealer Ace in single deck if they dealer will stand on soft 17
            shouldStand = ((dealerCard >= 2) && (dealerCard <= 8)) ||
                ((dealerCard == 1) && (options.numberOfDecks == 1) && !options.hitSoft17);
        }
    }
    else {
        // Stand on 17 or above
        if (handValue.total > 16) {
            shouldStand = true;
        }
        else if (handValue.total > 12) {
            // 13-16 you should stand against dealer 2-6
            shouldStand = (dealerCard >= 2) && (dealerCard <= 6) || (dealerCard == 10) && (handValue.total < 13 || handValue.total > 16);
        }
        else if (handValue.total == 12) {
            // Stand on dealer 4-6
            shouldStand = (dealerCard >= 4) && (dealerCard <= 6);
        }

        // Advanced option - in single deck a pair of 7s should stand against a dealer 10
        if ((options.strategyComplexity != 'simple') && (handValue.total == 14) && (playerCards[0] == 7) && (dealerCard == 10) && (options.numberOfDecks == 1)) {
            shouldStand = true;
        }
    }

    return shouldStand;
}

//
// Hit strategy
//
// Note this is the last action we check (we told them not to do anything else), so by default you should hit
// Since we don't have the full game state, it's assumed that the caller made sure not to call if the player
// took an action where the player has no choice of play (e.g. doubled or split aces)
//

function ShouldPlayerHit(playerCards, dealerCard, handValue, handCount, options) {
    // The only sanity check we'll do is that you haven't already busted
    return (handValue.total < 21);
}

//
// Hi-Lo strategy
//
// Adjussts the recommendation based on the Hi-Lo count as defined at
// http://wizardofodds.com/games/blackjack/card-counting/high-low/
// We re
//
function AdjustPlayForHiLoCount(playerCards, dealerCard, handValue, handCount, dealerCheckedBlackjack, options) {
    var canSplit = (playerCards[0] == playerCards[1]) && (playerCards.length == 2) && (handCount < options.maxSplitHands);
    var canDouble = ((playerCards.length == 2) && ((handCount == 1) || options.doubleAfterSplit)) &&
        ((handValue.total < options.doubleRange[0]) || (handValue.total > options.doubleRange[1]));
    var canSurrender = ((options.surrender == 'early') || (options.surrender == 'late')) && (playerCards.length == 2) && (handCount == 1);
    var surrenderMatrix = [
        { player: 14, dealer: 10, count: 3 },
        { player: 15, dealer: 10, count: 0 },
        { player: 15, dealer: 9, count: 2 },
        { player: 15, dealer: 1, count: 1 }
    ];

    // We may take insurance!
    if ((dealerCard == 1) && !dealerCheckedBlackjack && options.offerInsurance && (options.count.trueCount >= 3)) {
        return 'insurance';
    }
    else if ((handValue.total == 16) && (dealerCard == 10) && (options.count.trueCount > 0)) {
        return 'stand';
    }
    else if ((handValue.total == 15) && (dealerCard == 10) && (options.count.trueCount > 4)) {
        return 'stand';
    }
    else if (canSplit && (handValue.total == 20)) {
        if ((dealerCard == 5) && (options.count.trueCount >= 5)) {
            return 'split';
        }
        else if ((dealerCard == 6) && (options.count.trueCount >= 4)) {
            return 'split';
        }
    }
    else if (canDouble && (handValue.total == 10) && (dealerCard == 10) && (options.count.trueCount >= 4)) {
        return 'double';
    }
    else if ((handValue.total == 12) && (dealerCard == 3) && (options.count.trueCount >= 2)) {
        return 'stand';
    }
    else if ((handValue.total == 12) && (dealerCard == 2) && (options.count.trueCount >= 3)) {
        return 'stand';
    }
    else if (canDouble && (handValue.total == 11) && (dealerCard == 1) && (options.count.trueCount >= 1)) {
        return 'double';
    }
    else if (canDouble && (handValue.total == 9) && (dealerCard == 2) && (options.count.trueCount >= 1)) {
        return 'double';
    }
    else if (canDouble && (handValue.total == 10) && (dealerCard == 1) && (options.count.trueCount >= 4)) {
        return 'double';
    }
    else if (canDouble && (handValue.total == 9) && (dealerCard == 7) && (options.count.trueCount >= 3)) {
        return 'double';
    }
    else if ((handValue.total == 16) && (dealerCard == 9) && (options.count.trueCount >= 5)) {
        return 'stand';
    }
    else if ((handValue.total == 13) && (dealerCard == 2) && (options.count.trueCount < -1)) {
        return 'hit';
    }
    else if ((handValue.total == 12) && (dealerCard == 4) && (options.count.trueCount < 0)) {
        return 'hit';
    }
    else if ((handValue.total == 12) && (dealerCard == 5) && (options.count.trueCount < -2)) {
        return 'hit';
    }
    else if ((handValue.total == 12) && (dealerCard == 6) && (options.count.trueCount < -1)) {
        return 'hit';
    }
    else if ((handValue.total == 13) && (dealerCard == 3) && (options.count.trueCount < -2)) {
        return 'hit';
    }
    else if (canSurrender) {
        for (var i = 0; i < surrenderMatrix.length; i++) {
            if ((handValue.total == surrenderMatrix[i].player) && (dealerCard == surrenderMatrix[i].dealer)
                && (options.count.trueCount >= surrenderMatrix[i].count)) {
                return 'surrender';
            }
        }
    }

    // Nope, no adjustment
    return null;
}

// Special-case overrides based on exact composition of cards
function GetExactCompositionOverride(playerCards, dealerCard, handValue, handCount, dealerCheckedBlackjack, options) {
    // If exactComposition isn't set, no override
    if (options.strategyComplexity != 'exactComposition') {
        return null;
    }

    // Now look at strategies based on game options
    if ((options.numberOfDecks == 2) && (!options.hitSoft17)) {
        return TwoDeckStandSoft17(playerCards, dealerCard, handValue, handCount, dealerCheckedBlackjack, options);
    }
}

// Should you surrender based on the exact composition of your cards?
// return value of true means you should surrender (based on the exact cards in your hand)
// return value of false means you should NOT surrender
// return value of null means there is no opinion based on exact composition (continue processing via normal rules)
function GetSurrenderOverride(playerCards, dealerCard, handValue, handCount, options) {
    var shouldSurrender = null;

    if (options.surrender == 'early') {
        // Don't surrender 10/4 or 5/9 in single deck, or 4/10 in double deck against dealer 10
        if ((handValue.total == 14) && (dealerCard == 10)) {
            if ((options.numberOfDecks == 1) &&
                ((playerCards[0] == 4) || (playerCards[0] == 5) || (playerCards[0] == 9) || (playerCards[0] == 10))) {
                shouldSurrender = false;
            }
            if ((options.numberOfDecks == 2) && ((playerCards[0] == 4) || (playerCards[0] == 10))) {
                shouldSurrender = false;
            }
        }
    }
    // Late surrender against an Ace when dealer hits on soft 17
    else if ((options.hitSoft17) && (dealerCard == 1)) {
        // Single or double deck 8/7 doesn't surrender
        if ((handValue.total == 15) && (options.numberOfDecks <= 2) && ((playerCards[0] == 8) || (playerCards[0] == 7))) {
            shouldSurrender = false;
        }
        else if ((handValue.total == 17) && (options.numberOfDecks == 1) && ((playerCards[0] == 10) || (playerCards[0] == 7))) {
            shouldSurrender = true;
        }
    }
    // Late surrender against an Ace, dealer doesn't hit soft 17
    else if (dealerCard == 1) {
        // If it is a 9/7 single deck, we don't surrender
        if ((handValue.total == 16) && (options.numberOfDecks == 1) && ((playerCards[0] == 9) || (playerCards[0] == 7))) {
            shouldSurrender = false;
        }
    }
    // Late surrender against a non-Ace
    else {
        // 8/7 against 10 doesn't surrender
        if ((handValue.total == 15) && (dealerCard == 10) && ((playerCards[0] == 8) || (playerCards[0] == 7))) {
            shouldSurrender = false;
        }
    }

    return shouldSurrender;
}

// Recommended actions follow Basic Strategy, based on the rules currently in play
function EasyBasicStrategy(playerCards, dealerCard, handValue, handCount, dealerCheckedBlackjack, options) {
    // Can you split?
    if ((playerCards[0] == playerCards[1]) && (playerCards.length == 2) && (handCount < options.maxSplitHands)) {
        // Split unless 4s, 5s, and 10s
        if ((playerCards[0] != 4) && (playerCards[0] != 5) && (playerCards[0] != 10)) {
            return 'split';
        }
    }

    // Double
    if (((playerCards.length == 2) && ((handCount == 1) || options.doubleAfterSplit)) &&
        ((handValue.total >= options.doubleRange[0]) && (handValue.total <= options.doubleRange[1]))) {
        // Only on 9-11
        if ((handValue.total == 9) && (dealerCard < 7) && (dealerCard != 1)) {
            return 'double';
        }
        if ((handValue.total == 10) && (dealerCard < 10) && (dealerCard != 1)) {
            return 'double';
        }
        if (handValue.total == 11) {
            return 'double';
        }
    }

    // Hit and stand
    if (handValue.soft) {
        // Hit until you get to 17, 18 against dealer 9-Ace
        if ((handValue.total < 18) || ((handValue.total == 18) && ((dealerCard >= 9) || (dealerCard == 1)))) {
            return 'hit';
        }
    }

    if (handValue.total <= 11) {
        return 'hit';
    }
    else if (handValue.total >= 17) {
        return 'stand';
    }
    else {
        // Hit on 7 or above, else stand
        return ((dealerCard >= 7) || (dealerCard == 1)) ? 'hit' : 'stand';
    }
}

// Recommended actions follow simple guidelines:
// * always split aces and eights
// * double 9 and 10 vs. dealer low card, and double 11 always
// * hit on a soft 17 or less, stand on a soft 18 or more
// * stand on any hand 12+ on a dealer low card (never bust)
// * on a dealer high card, hit until 17+ (mimic the dealer)
function SuperEasyStrategy(playerCards, dealerCard, handValue, handCount, dealerCheckedBlackjack, options) {
    // Can you split?
    if ((playerCards[0] == playerCards[1]) && (playerCards.length == 2) && (handCount < options.maxSplitHands)) {
        // only split As and 8s
        if ((playerCards[0] == 1) || (playerCards[0] == 8)) {
            return 'split';
        }
    }

    // Double
    if (((playerCards.length == 2) && ((handCount == 1) || options.doubleAfterSplit)) &&
        ((handValue.total >= options.doubleRange[0]) && (handValue.total <= options.doubleRange[1]))) {
        // Only on 9-10 against a dealer low card
        if ((handValue.total == 9) && (dealerCard < 7) && (dealerCard != 1)) {
            return 'double';
        }
        if ((handValue.total == 10) && (dealerCard < 7) && (dealerCard != 1)) {
            return 'double';
        }
        if (handValue.total == 11) {
            return 'double';
        }
    }

    // Hit and stand
    if (handValue.soft) {
        // Hit on a soft 17 or less, stand on a soft 18 or more
        return (handValue.total < 18) ? 'hit' : 'stand';
    }

    // On a dealer low card, stand on any hand 12+ (never bust)
    if (handValue.total <= 11) {
        return 'hit';
    }
    else if ((dealerCard < 7) && (dealerCard != 1)) {
        return 'stand';
    }
    else {
        // On a dealer high card, hit until 17+ (mimic the dealer)
        // Hit on 7 or above, else stand
        return (handValue.total < 17) ? 'hit' : 'stand';
    }
}

// Recommended actions follow super-easy strategy, plus:
// * Split 2s, 3s, 6s, 7s, and 9s vs. a dealer low card
// * Double on 10 vs. a dealer 7, 8, or 9 (in addition to dealer 2 through 6)
// * Double A6, A7 vs. a dealer low card
function SimpleStrategy(playerCards, dealerCard, handValue, handCount, dealerCheckedBlackjack, options) {
    // If early surrender is allowed, check that now (that's what early surrender means - before dealer checks for blackjack
    if ((options.surrender == 'early') && (!handValue.soft && (handValue.total == 16) && (dealerCard == 10))) {
        return 'surrender';
    }

    // Can you split?
    if ((playerCards[0] == playerCards[1]) && (playerCards.length == 2) && (handCount < options.maxSplitHands)) {
        // Always split As and 8s
        if ((playerCards[0] == 1) || (playerCards[0] == 8)) {
            return 'split';
        }
        // Split unless 4s, 5s, and 10s against a dealer low card
        if ((playerCards[0] != 4) && (playerCards[0] != 5) && (playerCards[0] != 10) && (dealerCard < 7) && (dealerCard != 1)) {
            return 'split';
        }
    }

    // Double
    if (((playerCards.length == 2) && ((handCount == 1) || options.doubleAfterSplit)) &&
        ((handValue.total >= options.doubleRange[0]) && (handValue.total <= options.doubleRange[1]))) {
        // Only on 9 against a dealer low card
        if ((handValue.total == 9) && (dealerCard < 7) && (dealerCard != 1)) {
            return 'double';
        }
        // Double on 10 vs. a dealer 7, 8, or 9 (in addition to dealer 2 through 6)
        if ((handValue.total == 10) && (dealerCard < 10) && (dealerCard != 1)) {
            return 'double';
        }
        // Double A6, A7 vs. a dealer low card
        if (playerCards.includes(1) && (playerCards.includes(6) || playerCards.includes(7)) && (dealerCard < 7) && (dealerCard != 1)) {
            return 'double';
        }
        if (handValue.total == 11) {
            return 'double';
        }
    }

    // Hit and stand
    if (handValue.soft) {
        // Hit on a soft 17 or less, stand on a soft 18 or more
        return (handValue.total < 18) ? 'hit' : 'stand';
    }

    // On a dealer low card, stand on any hand 12+ (never bust)
    if (handValue.total <= 11) {
        return 'hit';
    }
    else if ((dealerCard < 7) && (dealerCard != 1)) {
        return 'stand';
    }
    else {
        // On a dealer high card, hit until 17+ (mimic the dealer)
        // Hit on 7 or above, else stand
        return (handValue.total < 17) ? 'hit' : 'stand';
    }
}

// Recommended actions follow super-easy and simple strategy, plus:
// * Double A2-A5 vs. a dealer 5,6
// * Stand on soft 18 or more Exception: Hit S18 vs 9, 10, Ace
// * Dealer low card: Never Bust Stand on 12 or more Exception: Hit 12 vs 2, 3
function GreatStrategy(playerCards, dealerCard, handValue, handCount, dealerCheckedBlackjack, options) {
    // If early surrender is allowed, check that now (that's what early surrender means - before dealer checks for blackjack
    if ((options.surrender == 'early') && (!handValue.soft && (handValue.total == 16) && (dealerCard == 10))) {
        return 'surrender';
    }

    // Can you split?
    if ((playerCards[0] == playerCards[1]) && (playerCards.length == 2) && (handCount < options.maxSplitHands)) {
        // Always split As and 8s
        if ((playerCards[0] == 1) || (playerCards[0] == 8)) {
            return 'split';
        }
        // Split unless 4s, 5s, and 10s against a dealer low card
        if ((playerCards[0] != 4) && (playerCards[0] != 5) && (playerCards[0] != 10) && (dealerCard < 7) && (dealerCard != 1)) {
            return 'split';
        }
    }

    // Double
    if (((playerCards.length == 2) && ((handCount == 1) || options.doubleAfterSplit)) &&
        ((handValue.total >= options.doubleRange[0]) && (handValue.total <= options.doubleRange[1]))) {
        // Only on 9 against a dealer low card
        if ((handValue.total == 9) && (dealerCard < 7) && (dealerCard != 1)) {
            return 'double';
        }
        // Double on 10 vs. a dealer 7, 8, or 9 (in addition to dealer 2 through 6)
        if ((handValue.total == 10) && (dealerCard < 10) && (dealerCard != 1)) {
            return 'double';
        }
        if (playerCards.includes(1)) {
            // Double A6, A7 vs. a dealer low card
            if ((playerCards.includes(6) || playerCards.includes(7)) && (dealerCard < 7) && (dealerCard != 1)) {
                return 'double';
            }
            // Double A2-A5 vs. a dealer 5,6
            if ((playerCards.includes(2) || playerCards.includes(3) || playerCards.includes(4) || playerCards.includes(5)) && ((dealerCard == 5) || (dealerCard == 6))) {
                return 'double';
            }
        }
        if (handValue.total == 11) {
            return 'double';
        }
    }

    // Hit and stand
    if (handValue.soft) {
        // Hit on a soft 17 or less
        if (handValue.total < 18) {
            return 'hit';
        }
        // Stand on soft 18 or more
        // Exception: Hit S18 vs 9, 10, Ace
        return (handValue.total == 18 && ((dealerCard > 8) || (dealerCard == 1))) ? 'hit' : 'stand';
    }

    // On a dealer low card, stand on any hand 12+ (never bust)
    // Exception: Hit 12 vs 2, 3
    if (handValue.total <= 11) {
        return 'hit';
    }
    else if ((handValue.total == 12) && ((dealerCard == 2) || (dealerCard == 3))) {
        return 'hit';
    }
    else if ((dealerCard < 7) && (dealerCard != 1)) {
        return 'stand';
    }
    else {
        // On a dealer high card, hit until 17+ (mimic the dealer)
        // Hit on 7 or above, else stand
        return (handValue.total < 17) ? 'hit' : 'stand';
    }
}

// Recommended actions follow Basic Strategy, based on the rules currently in play
function GetRecommendedPlayerAction(playerCards, dealerCard, handCount, dealerCheckedBlackjack, options) {
    const playerOptions = ExtractOptions(options);
    var exactCompositionOverride = null;
    var countResult = null;
    var handValue = HandTotal(playerCards);

    // If early surrender is allowed, check that now (that's what early surrender means - before dealer checks for blackjack
    if ((playerOptions.surrender == 'early') && (ShouldPlayerSurrender(playerCards, dealerCard, handValue, handCount, playerOptions))) {
        return 'surrender';
    }

    // OK, let's see if the count will change anything
    if (playerOptions.count.system == 'HiLo') {
        countResult = AdjustPlayForHiLoCount(playerCards, dealerCard, handValue, handCount, dealerCheckedBlackjack, playerOptions);
        if (countResult) {
            return countResult;
        }
    }

    // OK, if an ace is showing it's easy - never take insurance
    if (((dealerCard == 1) && !dealerCheckedBlackjack && playerOptions.offerInsurance)) {
        return 'noinsurance';
    }

    if ((playerOptions.strategyComplexity == 'easy')) {
        return EasyBasicStrategy(playerCards, dealerCard, handValue, handCount, dealerCheckedBlackjack, playerOptions);
    }

    if ((playerOptions.strategyComplexity == 'bjc-supereasy')) {
        return SuperEasyStrategy(playerCards, dealerCard, handValue, handCount, dealerCheckedBlackjack, playerOptions);
    }

    if ((playerOptions.strategyComplexity == 'bjc-simple')) {
        return SimpleStrategy(playerCards, dealerCard, handValue, handCount, dealerCheckedBlackjack, playerOptions);
    }

    if ((playerOptions.strategyComplexity == 'bjc-great')) {
        return GreatStrategy(playerCards, dealerCard, handValue, handCount, dealerCheckedBlackjack, playerOptions);
    }

    // OK, first, if there is an exact composition override use that
    exactCompositionOverride = GetExactCompositionOverride(playerCards, dealerCard, handValue, handCount, dealerCheckedBlackjack, playerOptions);
    if (exactCompositionOverride) {
        return exactCompositionOverride;
    }

    // Check each situation
    if (ShouldPlayerSplit(playerCards, dealerCard, handValue, handCount, playerOptions)) {
        return 'split';
    }
    else if (ShouldPlayerDouble(playerCards, dealerCard, handValue, handCount, playerOptions)) {
        return 'double';
    }
    // Note if early surrender is allowed we already checked, so no need to check again
    else if ((playerOptions.surrender != 'early') && ShouldPlayerSurrender(playerCards, dealerCard, handValue, handCount, playerOptions)) {
        return 'surrender';
    }
    else if (ShouldPlayerStand(playerCards, dealerCard, handValue, handCount, playerOptions)) {
        return 'stand';
    }
    else if (ShouldPlayerHit(playerCards, dealerCard, handValue, handCount, playerOptions)) {
        return 'hit';
    }

    // I got nothing
    return 'none';
}


// Custom JS 

/**
 * Click event that works in the following cases:
 * - Click on a card
 * - Click on a mini card
 * - Click on add letter
 * - Click on reset game
 */
document.addEventListener('click', function (e) {
    if (e.target) {
        if (e.target.classList.contains('card') &&
            !e.target.classList.contains('player-card--add-card')) {
            clickInCard(e.target);
            document.querySelector('.blackjack-calc__mini-cards-deck').classList.remove('hidden');
        } else if (e.target.parentNode.classList && e.target.parentNode.classList.contains('mini-card') && !e.target.parentNode.classList.contains('mini-card--disabled')) {
            clickInMiniCard(e.target);
            document.querySelector('.blackjack-calc__mini-cards-deck').classList.add('hidden');
        } else if (e.target.classList.contains('player-card--add-card')) {
            clickInAddCard();
        } else if (e.target.classList.contains('content__reset-game')) {
            resetGame();
        }
    }
});

/**
 * Event to be executed when changing the number of decks
 */
if(document.querySelector('#number-decks')){
    document.querySelector('#number-decks').addEventListener('change', function (event) {
        resetGame();
    })
}

/* Cards */

/**
 * Called when a card is clicked
 * 
 * @param {EventTarget} card Card that was clicked
 */
 function clickInCard(card) {
     if (document.querySelector('.card.card--selected')) {
        if (document.querySelector('.card.card--selected').getAttribute('card') != 'none') checkMiniCard(document.querySelector('.card.card--selected').getAttribute('card'), true);
        document.querySelector('.card.card--selected').classList.remove('card--selected');
    } else {
        const miniCards = document.querySelectorAll('.mini-card');
        for (const miniCard of miniCards) {
            if (card.getAttribute('card') == miniCard.getAttribute('card')) {
                checkMiniCard(miniCard.getAttribute('card'), false);
            } else {
                checkMiniCard(miniCard.getAttribute('card'), true);
            }
        }
    }
    card.classList.add('card--selected');
    if (card.getAttribute('card') != 'none') checkMiniCard(card.getAttribute('card'), false);
}

/**
 * Called when add card is clicked
 */
function clickInAddCard() {
    disableAddCard();
    document.querySelector('.player-cards').insertAdjacentHTML('beforeend',
        `<div class='card player-card' card='none'></div>`);
    clickInCard(document.querySelector(`.card.player-card[card='none']`));
    document.querySelector('.blackjack-calc__mini-cards-deck').classList.remove('hidden');
}

/**
 * Reset the game
 */
function resetGame() {
    enableAllMiniCards();
    resetAllCards();
    setBlockResult('choose-cards');
    document.querySelector('.player-cards').innerHTML = `<div class='card player-card' card='none'></div><div class='card player-card' card='none'></div>`;
    resetPlayerScore();
    resetDealerScore();
}

/**
 * Returns if the player already lost
 * 
 * @returns {bool} True if the player is over 21, False otherwise
 */
function checkPlayerLost() {
    if (isFinite(String(document.querySelector('.content__player-score').innerHTML))
        && document.querySelector('.content__player-score').innerHTML > 21) {
        return true;
    }
    return false;
}

/**
 * Reset all cards
 */
function resetAllCards() {
    const cards = document.querySelectorAll(`.card:not([card='none']):not(.player-card--add-card)`);
    for (const card of cards) {
        card.setAttribute('card', 'none');
        if (card.style.removeProperty) {
            card.style.removeProperty('background-image');
        } else {
            card.style.removeAttribute('background-image');
        }
        card.classList.add('cover');
    }
    if (document.querySelector('.card.card--selected')) document.querySelector('.card.card--selected').classList.remove('card--selected');
    if (document.querySelector(`.card[card='none']`)) document.querySelector(`.card[card='none']`).classList.add('card--selected');
}

/**
 * Enable button to add a card
 */
function enableAddCard() {
    if(document.querySelectorAll('.card.player-card').length < 9) {
        document.querySelector('.player-cards').insertAdjacentHTML('beforeend', `<div class='card player-card--add-card'>+</div>`);
    }
}

/**
 * Disable button to add a card and remove card that was added but not selected
 */
function disableAddCard() {
    if (document.querySelector(`.card.player-card--add-card`)) document.querySelector('.card.player-card--add-card').remove();
    if (document.querySelector(`.card.player-card[card='none']`)) document.querySelector(`.card.player-card[card='none']`).remove();
}


/* Mini cards */

/**
 * Called when a mini card is clicked
 * 
 * @param {EventTarget} miniCard Mini card that was clicked
 */
function clickInMiniCard(miniCard) {
    let beforeCard;
    if (document.querySelector('.card.card--selected').getAttribute('card')) beforeCard = document.querySelector('.card.card--selected').getAttribute('card');
    document.querySelector('.card.card--selected').setAttribute('card', miniCard.parentNode.getAttribute('card'));
    document.querySelector('.card.card--selected').style.backgroundImage = `url('${miniCard.parentNode.querySelector('img').getAttribute('src')}')`;
    document.querySelector('.card.card--selected').classList.remove('card--selected');
    if (document.querySelector(`.card[card='none']`)) document.querySelector(`.card[card='none']`).classList.add('card--selected');
    if (beforeCard != 'none') {
        enableMiniCard(beforeCard);
        checkMiniCard(beforeCard);
    }
    checkMiniCard(miniCard.parentNode.getAttribute('card'));
    calculateBestMove();
    checkMiniCards();
}

document.getElementById('close-cards-deck').addEventListener('click', function() {
    document.querySelector('.blackjack-calc__mini-cards-deck').classList.add('hidden');
});

/**
 * Check if cards are selected to disable cards
 */
function checkMiniCards() {
    if (!document.querySelector('.card.card--selected')) {
        disableAllMiniCards();
        if (checkPlayerLost()) {
            disableAddCard();
        } else if (!document.querySelector('.card.player-card--add-card')) {
            enableAddCard();
        }
    }
}

/**
 * Check if you have to disable a mini card
 * 
 * @param {string} miniCard Mini card to check
 * @param {bool} withMiniCard If the mini card itself has to be taken into account when counting
 */
function checkMiniCard(miniCard, withMiniCard = true) {
    const cardsUsed = document.querySelectorAll(`.card[card='${miniCard}']`);
    // const numberDecks = parseInt(document.getElementById('number-decks').value);
    const numberDecks = 1;
    if (withMiniCard) {
        if (cardsUsed.length >= numberDecks) {
            disableMiniCard(miniCard);
        } else {
            enableMiniCard(miniCard);
        }
    } else {
        if ((cardsUsed.length - 1) >= numberDecks) {
            disableMiniCard(miniCard);
        } else {
            enableMiniCard(miniCard);
        }
    }
}

/**
 * Disables a mini card
 * 
 * @param {string} miniCard Mini card to disable
 */
function disableMiniCard(miniCard) {
    document.querySelector(`.mini-card[card='${miniCard}']`).classList.add('mini-card--disabled');
}

/**
 * Enables a mini card
 * 
 * @param {string} miniCard Mini card to enable
 */
function enableMiniCard(miniCard) {
    document.querySelector(`.mini-card[card='${miniCard}']`).classList.remove('mini-card--disabled');
}

/**
 * Disables all mini cards
 */
function disableAllMiniCards() {
    const miniCards = document.querySelectorAll('.mini-card');
    for (const miniCard of miniCards) {
        if (!miniCard.classList.contains('mini-card--disabled')) miniCard.classList.add('mini-card--disabled');
    }
}

/**
 * Enable all mini cards
 */
function enableAllMiniCards() {
    const miniCards = document.querySelectorAll('.mini-card--disabled');
    for (const miniCard of miniCards) {
        miniCard.classList.remove('mini-card--disabled');
    }
}


/* Result */

/**
 * Calculate which is the best move
 */
function calculateBestMove() {
    let arrayPlayerCards = [];
    const playerCards = document.querySelectorAll(`.card.player-card:not([card='none'])`);
    for (let playerCard of playerCards) {
        arrayPlayerCards.push(getRealCardValue(playerCard.getAttribute('card').charAt(0)));
    }
    const dealer = document.querySelector('.card.dealer-card').getAttribute('card');
    // const numberDecks = parseInt(document.getElementById('number-decks').value);
    const numberDecks = 1;
    // const result = GetRecommendedPlayerAction(arrayPlayerCards, dealer, 1, true, { numberOfDecks: numberDecks });
    const result = GetRecommendedPlayerAction(arrayPlayerCards, getRealCardValue(document.querySelector(".card.dealer-card").getAttribute('card').charAt(0)), 1, true, { numberOfDecks: 1, strategyComplexity: "simple" });
    
    setPlayerScore(arrayPlayerCards);
    setDealerScore(dealer);
    document.getElementById('blackjack-calc').setAttribute('status', 'none');
    if (checkPlayerLost()) {
        document.getElementById('blackjack-calc').setAttribute('status', 'lost');
        setBlockResult('lost');
        disableAllMiniCards();
        disableAddCard();
    } else if (playerCards.length >= 2 && result !== 'none' && dealer !== 'none') {
        setBlockResult('best-move');
        document.querySelector('.content__result').innerHTML = result;
        document.querySelector('.content__result').classList.add('content__result--maximize');
        document.getElementById('blackjack-calc').setAttribute('status', result);
    }
}

/**
 * Get the real value of the card in poker
 * 
 * @param {string} card Card to evaluate
 * @param {Number} aceValue Ace value (1 or 11)
 * @returns {Number} Real value of the card
 */
function getRealCardValue(card, aceValue = 1) {
    if (card == 'A') {
        return aceValue;
    } else if (card == 'K' ||
        card == 'Q' ||
        card == 'J' ||
        card == 'T') {
        return 10;
    } else {
        return Number(card);
    }
}

/**
 * Reset player value
 */
function resetPlayerScore() {
    document.querySelector('.content__player-score').innerHTML = '-';
}

/**
 * Reset dealer value
 */
function resetDealerScore() {
    document.querySelector('.content__dealer-score').innerHTML = '-';
}

/**
 * Set the value of the player's cards
 * 
 * @param {array[string]} playerCards Player cards
 */
function setPlayerScore(playerCards) {
    if (playerCards.length == 2 && isFinite(String(playerCards[0])) && !isFinite(String(playerCards[1]))) {
        document.querySelector('.content__player-score').innerHTML = (playerCards[0] == 1) ? 11 : playerCards[0];
    } else if (playerCards.length == 2 && isFinite(String(playerCards[1])) && !isFinite(String(playerCards[0]))) {
        document.querySelector('.content__player-score').innerHTML = (playerCards[1] == 1) ? 11 : playerCards[1];
    } else {
        playerCards = playerCards.filter(function (value) {
            return !Number.isNaN(value);
        });
        const handValue = HandTotal(playerCards);
        if (isFinite(String(handValue.total))) document.querySelector('.content__player-score').innerHTML = handValue.total;
    }
}

/**
 * Set the value of the dealer's cards
 * 
 * @param {string} dealerCard Dealer card
 */
function setDealerScore(dealerCard) {
    if (dealerCard != 'none') document.querySelector('.content__dealer-score').innerHTML = getRealCardValue(dealerCard.charAt(0), 11);
}

/**
 * Show the result in the result block
 * 
 * @param {string} result Result to be set
 */
function setBlockResult(result) {
    if (result === 'lost') {
        document.querySelector('.content__block-result').innerHTML = `<p class='content__result'>you lost</p>`;
    } else if (result === 'choose-cards') {
        document.querySelector('.content__block-result').innerHTML = '<p><b>Choose the cards</b></p>';
    } else if (result === 'best-move') {
        document.querySelector('.content__block-result').innerHTML = `<p>Your best next move</p><p class='content__result'></p>`;
    }
}
