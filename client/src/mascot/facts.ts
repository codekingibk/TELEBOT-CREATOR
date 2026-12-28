export interface NibFact {
  id: string;
  kind: string;
  text: string;
}

/**
 * Random facts Nib tells in its speech bubble.
 * Wording rule: these strings end up in document.body.innerText during e2e runs, so never use
 * UI-critical substrings ("credits", "Apply patch", "dismissed", "Saved", "unsaved", "maintenance",
 * "deleted", "the tour", "Under maintenance").
 */
export const FACTS: NibFact[] = [
  { id: "octopus", kind: "Sea life", text: "Octopuses have three hearts. Two pump blood to the gills and one pumps it to the rest of the body." },
  { id: "honey", kind: "Food", text: "Honey never spoils. Pots of it found in Egyptian tombs were still edible after 3,000 years." },
  { id: "venus", kind: "Space", text: "A day on Venus is longer than its year: 243 Earth days to spin once, 225 to orbit the Sun." },
  { id: "banana", kind: "Botany", text: "Bananas are berries. Strawberries are not." },
  { id: "moth", kind: "Code", text: "The first computer bug was a real moth, taped into a Harvard logbook in 1947." },
  { id: "js10", kind: "Code", text: "JavaScript was designed and written in 10 days in May 1995 by Brendan Eich." },
  { id: "nodev8", kind: "Code", text: "Node.js runs JavaScript outside the browser on V8, the same engine that powers Chrome." },
  { id: "flamingo", kind: "Words", text: "A group of flamingos is called a flamboyance." },
  { id: "shark", kind: "Deep time", text: "Sharks are older than trees: sharks appeared 450 million years ago, trees about 385 million." },
  { id: "chess", kind: "Numbers", text: "There are more possible chess games than atoms in the observable universe." },
  { id: "eiffel", kind: "Engineering", text: "The Eiffel Tower grows about 15 cm taller in summer as its iron expands in the heat." },
  { id: "wombat", kind: "Animals", text: "Wombats produce cube-shaped droppings, which stops them rolling away." },
  { id: "robot", kind: "Words", text: "The word robot comes from the Czech robota, meaning forced labour. Karel Čapek coined it in 1920." },
  { id: "lightning", kind: "Weather", text: "Lightning is about five times hotter than the surface of the Sun." },
  { id: "html18", kind: "Web", text: "The first website went live in 1991, and early HTML had just 18 tags." },
  { id: "teapot", kind: "Web", text: "HTTP status 418, I'm a teapot, began as an April Fools' joke in 1998 and is still reserved." },
  { id: "space-smell", kind: "Space", text: "Space smells like seared steak and hot metal, according to astronauts who smelled it on their suits." },
  { id: "neutron", kind: "Space", text: "A teaspoon of neutron star would weigh about 6 billion tonnes on Earth." },
  { id: "cows", kind: "Animals", text: "Cows have best friends and get stressed when they are kept apart." },
  { id: "tittle", kind: "Words", text: "The dot over a lowercase i or j is called a tittle." },
  { id: "brain", kind: "Body", text: "Your brain uses about 20% of your body's energy and makes up only 2% of your weight." },
  { id: "mit-password", kind: "Code", text: "The first computer passwords were handed out at MIT in 1961 to stop students hogging the mainframe." },
  { id: "otters", kind: "Animals", text: "Sea otters hold hands while they sleep so they do not drift apart." },
  { id: "eye", kind: "Body", text: "The human eye can tell apart about 10 million colours." },
  { id: "core", kind: "Deep time", text: "Earth's core is about as hot as the Sun's surface, roughly 5,400 °C." },
  { id: "jiffy", kind: "Numbers", text: "A jiffy is a real unit of time: how long light takes to cross one centimetre of vacuum, about 33 picoseconds." },
  { id: "at-sign", kind: "Web", text: "Ray Tomlinson picked @ for email addresses in 1971 because it was rarely used elsewhere." },
  { id: "hummingbird", kind: "Animals", text: "Hummingbirds are the only birds that can fly backwards." },
  { id: "antarctica", kind: "Geography", text: "Antarctica is the largest desert on Earth because it gets so little rain or snow." },
  { id: "algorithm", kind: "Code", text: "The word algorithm comes from al-Khwarizmi, a 9th-century Persian mathematician." },
  { id: "bot-api", kind: "Telegram", text: "Telegram's Bot API opened to everyone in June 2015, so a single token is all a bot needs to run." },
  { id: "spacesuit", kind: "Space", text: "A NASA spacesuit costs about $12 million, most of it in the backpack life-support system." },
];

/** Pick a fact, avoiding an immediate repeat of the previous one. */
export function pickFact(previousId: string | null): NibFact {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = FACTS[Math.floor(Math.random() * FACTS.length)];
    if (candidate.id !== previousId) return candidate;
  }
  const fallback = FACTS.find((fact) => fact.id !== previousId);
  return fallback ?? FACTS[0];
}
