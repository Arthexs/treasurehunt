// Forgiving answer comparison, so "Échø!", " echo " and "ECHO" all count as
// "echo". Games use this through ctx.check() rather than comparing strings
// themselves, so every stage is equally forgiving about typing.

function normalize(text) {
  return String(text == null ? '' : text)
    .normalize('NFD') // split letters from their accents: "é" -> "e" + "´"
    .replace(/[̀-ͯ]/g, '') // ...then drop the accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ') // punctuation and symbols become spaces
    .trim()
    .replace(/\s+/g, ' ');
}

// `accepted` can be one string or a list of acceptable answers.
function isMatch(input, accepted) {
  const guess = normalize(input);
  if (!guess) return false;
  const options = Array.isArray(accepted) ? accepted : [accepted];
  return options.some((option) => normalize(option) === guess);
}

module.exports = { normalize, isMatch };
