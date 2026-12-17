// Domain Model: woningtypes en wanneer een woning een appartement is.

export const WONINGTYPES = {
  grondgebonden: 'Grondgebonden woningen',
  appartementen: 'Appartementen',
}

// Vanaf zoveel adressen in één pand spreken we van een appartementencomplex, net als bij de clusters.
export const APPARTEMENT_VANAF = 4

export function isAppartement(aantalAdressenInPand) {
  return aantalAdressenInPand >= APPARTEMENT_VANAF
}
