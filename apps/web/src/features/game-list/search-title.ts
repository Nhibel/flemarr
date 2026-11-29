// No-Intro and Redump move a leading article to the end of the main title:
// "Legend of Zelda, The - A Link to the Past". Search engines index it first.
const TRAILING_ARTICLE = /^(.+), (The|A|An|Le|La|Les|Der|Die|Das|El|Los|Las|Il)$/;

const MOBYGAMES_SEARCH = 'https://www.mobygames.com/search/?q=';

/**
 * The title a person would type to find a DAT game on a games site: no
 * region, revision, language or disc tags, article back in front of the
 * main title (the subtitle after " - " keeps its place).
 */
export function searchTitle(name: string): string {
  const title = (name.split(' (')[0] ?? name).trim();
  const [main = title, ...subtitles] = title.split(' - ');
  return [frontArticle(main), ...subtitles].join(' - ');
}

function frontArticle(title: string): string {
  const match = TRAILING_ARTICLE.exec(title);
  if (match === null) return title;
  const [, rest, article] = match;
  return `${article} ${rest}`;
}

/**
 * MobyGames' search for a game, not its page: MobyGames knows a game by its
 * own id, which nothing in a DAT gives. Its results list each match with
 * its platforms, one click from the page.
 */
export function mobyGamesSearchUrl(name: string): string {
  return MOBYGAMES_SEARCH + encodeURIComponent(searchTitle(name));
}
