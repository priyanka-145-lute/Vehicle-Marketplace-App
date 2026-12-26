const decode = value => {
  try {return decodeURIComponent(value.replace(/\+/g, ' ')).trim();} catch {return '';}
};

export const isGoogleMapLink = link =>
  /^https?:\/\/(?:(?:[a-z0-9-]+\.)*google\.[a-z]{2,3}(?:\.[a-z]{2})?|maps\.app\.goo\.gl|goo\.gl)(?:[/?#]|$)/i.test(link || '');

// Reads the pinned location from a full Google Maps URL. Exact pin
// coordinates win over a search query, place name or the visible map centre.
export const getMapQuery = link => {
  if (!isGoogleMapLink(link)) {return '';}
  const pin = link.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (pin) {return `${pin[1]},${pin[2]}`;}
  const search = link.match(/[?&](?:q|query|destination|daddr|ll)=([^&#]+)/i);
  if (search && decode(search[1])) {return decode(search[1]);}
  const place = link.match(/\/maps\/(?:place|search)\/([^/?#@]+)/i);
  if (place && decode(place[1])) {return decode(place[1]);}
  const centre = link.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  return centre ? `${centre[1]},${centre[2]}` : '';
};
