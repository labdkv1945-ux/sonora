import type {
  AlbumDetail,
  AlbumSummary,
  ArtistDetail,
  ArtistRef,
  ArtistSummary,
  BrowseItem,
  HomeSection,
  MoodCategory,
  PlaylistDetail,
  PlaylistSummary,
  SearchFilter,
  Track,
} from '../../types/music.ts';
import { parseDurationText } from '../../utils/format.ts';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRecord = Record<string, any>;

function isObj(v: unknown): v is AnyRecord {
  return typeof v === 'object' && v !== null;
}

export function extractText(node: unknown): string {
  if (!isObj(node)) return '';
  if (typeof node.simpleText === 'string') return node.simpleText;
  if (Array.isArray(node.runs)) {
    return node.runs.map((r) => (isObj(r) && typeof r.text === 'string' ? r.text : '')).join('');
  }
  return '';
}

export function pickBestThumbnail(node: unknown): string {
  if (!isObj(node)) return '';
  const list: unknown[] =
    (isObj(node.musicThumbnailRenderer) && node.musicThumbnailRenderer.thumbnail?.thumbnails) ||
    (isObj(node.thumbnailRenderer) && node.thumbnailRenderer.musicThumbnailRenderer?.thumbnail?.thumbnails) ||
    (isObj(node.thumbnail) && node.thumbnail.thumbnails) ||
    (Array.isArray(node.thumbnails) ? node.thumbnails : []);

  if (!Array.isArray(list) || list.length === 0) return '';
  let best = '';
  let bestScore = -1;
  for (const t of list) {
    if (!isObj(t) || typeof t.url !== 'string') continue;
    const score = (Number(t.width) || 0) * (Number(t.height) || 0) || t.url.length;
    if (score >= bestScore) {
      bestScore = score;
      best = t.url;
    }
  }
  return best.startsWith('//') ? `https:${best}` : best;
}

function getBrowseId(endpoint: unknown): string | undefined {
  if (!isObj(endpoint)) return undefined;
  if (isObj(endpoint.browseEndpoint) && typeof endpoint.browseEndpoint.browseId === 'string') {
    return endpoint.browseEndpoint.browseId;
  }
  return undefined;
}

function getPageType(endpoint: unknown): string | undefined {
  if (!isObj(endpoint)) return undefined;
  return endpoint.browseEndpoint?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType;
}

function getVideoId(node: unknown): string | undefined {
  if (!isObj(node)) return undefined;
  if (typeof node.videoId === 'string' && node.videoId) return node.videoId;
  const ep = node.watchEndpoint || node.navigationEndpoint?.watchEndpoint || node.playNavigationEndpoint?.watchEndpoint;
  if (isObj(ep) && typeof ep.videoId === 'string' && ep.videoId) return ep.videoId;
  return undefined;
}

function parseRunsAsArtistsAndMeta(runs: unknown[]): {
  artists: ArtistRef[];
  album?: { name: string; id?: string };
  durationText?: string;
  year?: string;
  plays?: string;
} {
  const artists: ArtistRef[] = [];
  let album: { name: string; id?: string } | undefined;
  let durationText: string | undefined;
  let year: string | undefined;
  let plays: string | undefined;

  // Split runs by separator dots
  const segments: AnyRecord[][] = [];
  let current: AnyRecord[] = [];
  for (const r of runs) {
    if (!isObj(r)) continue;
    const text = typeof r.text === 'string' ? r.text : '';
    if (text.trim() === '•' || text.trim() === '·') {
      if (current.length > 0) segments.push(current);
      current = [];
    } else if (text.trim().length > 0) {
      current.push(r);
    }
  }
  if (current.length > 0) segments.push(current);

  for (const seg of segments) {
    const joined = seg.map((s) => String(s.text ?? '')).join('').trim();
    if (!joined) continue;

    if (/^\d{1,2}(:\d{2}){1,2}$/.test(joined)) {
      durationText = joined;
      continue;
    }
    if (/^\d{4}$/.test(joined)) {
      year = joined;
      continue;
    }
    if (/plays|views|listeners/i.test(joined)) {
      plays = joined;
      continue;
    }
    if (/^(song|video|album|single|ep|artist|playlist|podcast|episode)$/i.test(joined)) {
      continue;
    }

    const firstNav = seg.find((s) => isObj(s.navigationEndpoint));
    const pageType = firstNav ? getPageType(firstNav.navigationEndpoint) : undefined;
    const browseId = firstNav ? getBrowseId(firstNav.navigationEndpoint) : undefined;

    if (pageType === 'MUSIC_PAGE_TYPE_ALBUM' || (browseId && browseId.startsWith('MPREb_'))) {
      album = { name: joined, id: browseId };
    } else if (
      pageType === 'MUSIC_PAGE_TYPE_ARTIST' ||
      pageType === 'MUSIC_PAGE_TYPE_USER_CHANNEL' ||
      (browseId && browseId.startsWith('UC'))
    ) {
      for (const s of seg) {
        const sText = String(s.text ?? '').trim();
        if (!sText || sText === ',' || sText === '&') continue;
        const sId = getBrowseId(s.navigationEndpoint);
        artists.push({ name: sText, id: sId });
      }
    } else if (artists.length === 0) {
      artists.push({ name: joined, id: browseId });
    } else if (!album) {
      album = { name: joined, id: browseId };
    }
  }

  return { artists, album, durationText, year, plays };
}

export function parseResponsiveListItem(renderer: unknown, fallbackType?: SearchFilter): BrowseItem | null {
  if (!isObj(renderer)) return null;
  const cols: AnyRecord[] = Array.isArray(renderer.flexColumns) ? renderer.flexColumns : [];
  const titleRuns = cols[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs ?? [];
  const title = extractText({ runs: titleRuns }).trim();
  if (!title) return null;

  const metaRuns: AnyRecord[] = [];
  for (let i = 1; i < cols.length; i++) {
    const r = cols[i]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs;
    if (Array.isArray(r)) {
      if (metaRuns.length > 0) metaRuns.push({ text: ' • ' });
      metaRuns.push(...r);
    }
  }
  const fixedCols: AnyRecord[] = Array.isArray(renderer.fixedColumns) ? renderer.fixedColumns : [];
  const fixedText = fixedCols[0]?.musicResponsiveListItemFixedColumnRenderer?.text;
  const fixedDuration = extractText(fixedText).trim();

  const thumbnail = pickBestThumbnail(renderer.thumbnail);
  const navEp = renderer.navigationEndpoint;
  const browseId = getBrowseId(navEp);
  const pageType = getPageType(navEp);

  const overlayVideoId =
    getVideoId(renderer.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer) ||
    getVideoId(renderer.playlistItemData) ||
    getVideoId(titleRuns[0]?.navigationEndpoint) ||
    getVideoId(navEp);

  const meta = parseRunsAsArtistsAndMeta(metaRuns);
  const durationText = parseDurationText(fixedDuration) !== undefined ? fixedDuration : meta.durationText;
  const explicit = Array.isArray(renderer.badges)
    ? renderer.badges.some((b: AnyRecord) => b?.musicInlineBadgeRenderer?.icon?.iconType === 'MUSIC_EXPLICIT_BADGE')
    : false;

  // Determine item kind
  if (
    pageType === 'MUSIC_PAGE_TYPE_ARTIST' ||
    pageType === 'MUSIC_PAGE_TYPE_USER_CHANNEL' ||
    fallbackType === 'artists'
  ) {
    if (browseId) {
      const artist: ArtistSummary = {
        id: browseId,
        name: title,
        subscribers: meta.plays || extractText({ runs: metaRuns.filter((r) => /subscriber|listener/i.test(String(r.text))) }),
        thumbnail,
      };
      return { kind: 'artist', item: artist };
    }
  }

  if (pageType === 'MUSIC_PAGE_TYPE_ALBUM' || (browseId?.startsWith('MPREb_') && fallbackType !== 'songs')) {
    if (browseId) {
      const album: AlbumSummary = {
        id: browseId,
        title,
        artists: meta.artists.length > 0 ? meta.artists : [{ name: 'Various artists' }],
        year: meta.year,
        thumbnail,
      };
      return { kind: 'album', item: album };
    }
  }

  if (pageType === 'MUSIC_PAGE_TYPE_PLAYLIST' || (browseId?.startsWith('VL') && !overlayVideoId)) {
    if (browseId) {
      const pl: PlaylistSummary = {
        id: browseId,
        title,
        author: meta.artists.map((a) => a.name).join(', ') || undefined,
        itemCount: meta.plays,
        thumbnail,
      };
      return { kind: 'playlist', item: pl };
    }
  }

  if (overlayVideoId) {
    const typeHint = extractText({ runs: metaRuns }).toLowerCase();
    const isVideo = fallbackType === 'videos' || (!fallbackType && /\bvideo\b/.test(typeHint));
    const track: Track = {
      id: overlayVideoId,
      title,
      artists: meta.artists.length > 0 ? meta.artists : [{ name: 'Unknown artist' }],
      album: meta.album,
      durationText,
      durationSeconds: parseDurationText(durationText),
      thumbnail,
      type: isVideo ? 'video' : 'song',
      explicit,
      year: meta.year,
      plays: meta.plays,
    };
    return { kind: 'track', item: track };
  }

  if (browseId) {
    const pl: PlaylistSummary = {
      id: browseId,
      title,
      author: meta.artists[0]?.name,
      thumbnail,
    };
    return { kind: 'playlist', item: pl };
  }

  return null;
}

export function parseTwoRowItem(renderer: unknown): BrowseItem | null {
  if (!isObj(renderer)) return null;
  const title = extractText(renderer.title).trim();
  if (!title) return null;

  const subtitleRuns = Array.isArray(renderer.subtitle?.runs) ? renderer.subtitle.runs : [];
  const thumbnail = pickBestThumbnail(renderer.thumbnailRenderer || renderer.thumbnail);
  const navEp = renderer.navigationEndpoint;
  const browseId = getBrowseId(navEp);
  const pageType = getPageType(navEp);
  const videoId = getVideoId(navEp) || getVideoId(renderer.thumbnailOverlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer);
  const meta = parseRunsAsArtistsAndMeta(subtitleRuns);

  if (pageType === 'MUSIC_PAGE_TYPE_ARTIST' || pageType === 'MUSIC_PAGE_TYPE_USER_CHANNEL') {
    if (!browseId) return null;
    return {
      kind: 'artist',
      item: {
        id: browseId,
        name: title,
        subscribers: extractText(renderer.subtitle).trim(),
        thumbnail,
      },
    };
  }

  if (pageType === 'MUSIC_PAGE_TYPE_ALBUM' || browseId?.startsWith('MPREb_')) {
    if (!browseId) return null;
    return {
      kind: 'album',
      item: {
        id: browseId,
        title,
        artists: meta.artists.length > 0 ? meta.artists : [{ name: 'Various artists' }],
        year: meta.year,
        type: /single/i.test(extractText(renderer.subtitle)) ? 'Single' : /ep/i.test(extractText(renderer.subtitle)) ? 'EP' : 'Album',
        thumbnail,
      },
    };
  }

  if (pageType === 'MUSIC_PAGE_TYPE_PLAYLIST' || browseId?.startsWith('VL') || browseId?.startsWith('RDCLAK')) {
    if (!browseId) return null;
    return {
      kind: 'playlist',
      item: {
        id: browseId,
        title,
        author: meta.artists.map((a) => a.name).join(', ') || extractText(renderer.subtitle).trim() || undefined,
        thumbnail,
      },
    };
  }

  if (videoId) {
    return {
      kind: 'track',
      item: {
        id: videoId,
        title,
        artists: meta.artists.length > 0 ? meta.artists : [{ name: 'Unknown artist' }],
        album: meta.album,
        durationText: meta.durationText,
        durationSeconds: parseDurationText(meta.durationText),
        thumbnail,
        type: 'song',
        year: meta.year,
        plays: meta.plays,
      },
    };
  }

  return null;
}

export function extractSectionsFromBrowse(data: unknown): HomeSection[] {
  if (!isObj(data)) return [];
  const tabs: AnyRecord[] = data.contents?.singleColumnBrowseResultsRenderer?.tabs ?? [];
  const contents: AnyRecord[] = tabs[0]?.tabRenderer?.content?.sectionListRenderer?.contents ?? [];
  const sections: HomeSection[] = [];

  contents.forEach((sec, idx) => {
    const carousel = sec?.musicCarouselShelfRenderer;
    if (carousel) {
      const header = carousel.header?.musicCarouselShelfBasicHeaderRenderer;
      const title = extractText(header?.title).trim();
      const subtitle = extractText(header?.strapline).trim() || undefined;
      const rawItems: AnyRecord[] = Array.isArray(carousel.contents) ? carousel.contents : [];
      const items: BrowseItem[] = [];
      let isQuickPicks = false;

      for (const entry of rawItems) {
        if (entry?.musicResponsiveListItemRenderer) {
          isQuickPicks = true;
          const parsed = parseResponsiveListItem(entry.musicResponsiveListItemRenderer);
          if (parsed) items.push(parsed);
        } else if (entry?.musicTwoRowItemRenderer) {
          const parsed = parseTwoRowItem(entry.musicTwoRowItemRenderer);
          if (parsed) items.push(parsed);
        }
      }

      if (items.length > 0 && title) {
        sections.push({
          id: `sec-${idx}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          title,
          subtitle,
          layout: isQuickPicks ? 'quick-picks' : 'carousel',
          items,
        });
      }
      return;
    }

    const shelf = sec?.musicShelfRenderer;
    if (shelf) {
      const title = extractText(shelf.title).trim() || 'Featured';
      const rawItems: AnyRecord[] = Array.isArray(shelf.contents) ? shelf.contents : [];
      const items: BrowseItem[] = [];
      for (const entry of rawItems) {
        const parsed = parseResponsiveListItem(entry?.musicResponsiveListItemRenderer);
        if (parsed) items.push(parsed);
      }
      if (items.length > 0) {
        sections.push({
          id: `shelf-${idx}`,
          title,
          layout: 'quick-picks',
          items,
        });
      }
    }
  });

  return sections;
}

export function extractMoodCategories(data: unknown): MoodCategory[] {
  if (!isObj(data)) return [];
  const tabs: AnyRecord[] = data.contents?.singleColumnBrowseResultsRenderer?.tabs ?? [];
  const contents: AnyRecord[] = tabs[0]?.tabRenderer?.content?.sectionListRenderer?.contents ?? [];
  const moods: MoodCategory[] = [];

  for (const sec of contents) {
    const grid = sec?.gridRenderer?.items ?? [];
    for (const item of grid) {
      const btn = item?.musicNavigationButtonRenderer;
      if (!btn) continue;
      const title = extractText(btn.buttonText).trim();
      const browseId = getBrowseId(btn.clickCommand);
      const params = btn.clickCommand?.browseEndpoint?.params;
      const stripe = btn.solid?.leftStripeColor;
      const color = typeof stripe === 'number' ? `#${(stripe & 0xffffff).toString(16).padStart(6, '0')}` : undefined;
      if (title) moods.push({ title, browseId, params, color });
    }
  }
  return moods;
}

export function parseSearchResponse(data: unknown, filter: SearchFilter): { items: BrowseItem[]; continuation?: string } {
  if (!isObj(data)) return { items: [] };

  const items: BrowseItem[] = [];
  let continuation: string | undefined;

  // Continuation response
  if (isObj(data.continuationContents?.musicShelfContinuation)) {
    const cont = data.continuationContents.musicShelfContinuation;
    const raw: AnyRecord[] = Array.isArray(cont.contents) ? cont.contents : [];
    for (const entry of raw) {
      const parsed = parseResponsiveListItem(entry?.musicResponsiveListItemRenderer, filter === 'all' ? undefined : filter);
      if (parsed) items.push(parsed);
    }
    continuation = cont.continuations?.[0]?.nextContinuationData?.continuation;
    return { items, continuation };
  }

  const tabs: AnyRecord[] = data.contents?.tabbedSearchResultsRenderer?.tabs ?? [];
  const sectionList: AnyRecord[] = tabs[0]?.tabRenderer?.content?.sectionListRenderer?.contents ?? [];

  for (const sec of sectionList) {
    // Card shelf (top result)
    const card = sec?.musicCardShelfRenderer;
    if (card) {
      const title = extractText(card.title).trim();
      const subtitleRuns = card.subtitle?.runs ?? [];
      const thumbnail = pickBestThumbnail(card.thumbnail);
      const navEp = card.title?.runs?.[0]?.navigationEndpoint;
      const videoId = getVideoId(navEp) || getVideoId(card.buttons?.[0]?.buttonRenderer?.command);
      const browseId = getBrowseId(navEp);
      const pageType = getPageType(navEp);
      const meta = parseRunsAsArtistsAndMeta(subtitleRuns);

      if (title && (videoId || browseId)) {
        if (pageType === 'MUSIC_PAGE_TYPE_ARTIST' && browseId) {
          items.push({ kind: 'artist', item: { id: browseId, name: title, subscribers: meta.plays, thumbnail } });
        } else if (pageType === 'MUSIC_PAGE_TYPE_ALBUM' && browseId) {
          items.push({ kind: 'album', item: { id: browseId, title, artists: meta.artists, year: meta.year, thumbnail } });
        } else if (videoId) {
          items.push({
            kind: 'track',
            item: {
              id: videoId,
              title,
              artists: meta.artists.length > 0 ? meta.artists : [{ name: 'Unknown artist' }],
              album: meta.album,
              durationText: meta.durationText,
              durationSeconds: parseDurationText(meta.durationText),
              thumbnail,
              type: 'song',
            },
          });
        }
      }
      if (Array.isArray(card.contents)) {
        const inheritedArtist: ArtistRef | null =
          pageType === 'MUSIC_PAGE_TYPE_ARTIST' && title ? { name: title, id: browseId } : null;
        for (const c of card.contents) {
          const parsed = parseResponsiveListItem(c?.musicResponsiveListItemRenderer);
          if (!parsed) continue;
          if (parsed.kind === 'track' && inheritedArtist && parsed.item.artists[0]?.name === 'Unknown artist') {
            parsed.item.artists = [inheritedArtist];
          }
          items.push(parsed);
        }
      }
    }

    const itemSection = sec?.itemSectionRenderer;
    if (itemSection && Array.isArray(itemSection.contents)) {
      for (const entry of itemSection.contents) {
        if (entry?.musicResponsiveListItemRenderer) {
          const parsed = parseResponsiveListItem(entry.musicResponsiveListItemRenderer, filter === 'all' ? undefined : filter);
          if (parsed) items.push(parsed);
        } else if (entry?.musicShelfRenderer) {
          for (const sub of entry.musicShelfRenderer.contents ?? []) {
            const parsed = parseResponsiveListItem(sub?.musicResponsiveListItemRenderer, filter === 'all' ? undefined : filter);
            if (parsed) items.push(parsed);
          }
        }
      }
    }

    const shelf = sec?.musicShelfRenderer;
    if (shelf) {
      const shelfTitle = extractText(shelf.title).toLowerCase();
      let hint: SearchFilter | undefined = filter === 'all' ? undefined : filter;
      if (!hint) {
        if (shelfTitle.includes('artist')) hint = 'artists';
        else if (shelfTitle.includes('album')) hint = 'albums';
        else if (shelfTitle.includes('playlist')) hint = 'playlists';
        else if (shelfTitle.includes('video')) hint = 'videos';
        else if (shelfTitle.includes('song')) hint = 'songs';
      }
      const raw: AnyRecord[] = Array.isArray(shelf.contents) ? shelf.contents : [];
      for (const entry of raw) {
        const parsed = parseResponsiveListItem(entry?.musicResponsiveListItemRenderer, hint);
        if (parsed) items.push(parsed);
      }
      if (!continuation) {
        continuation = shelf.continuations?.[0]?.nextContinuationData?.continuation;
      }
    }
  }

  return { items, continuation };
}

export function parseArtistDetail(data: unknown, id: string): ArtistDetail | null {
  if (!isObj(data)) return null;
  const header =
    data.header?.musicImmersiveHeaderRenderer ||
    data.header?.musicVisualHeaderRenderer ||
    data.header?.musicHeaderRenderer;
  const name = extractText(header?.title).trim();
  if (!name) return null;

  const thumbnail = pickBestThumbnail(header?.foregroundThumbnail || header?.thumbnail);
  const banner = pickBestThumbnail(header?.thumbnail);
  const description = extractText(header?.description).trim() || undefined;
  const subscribers = extractText(header?.subscriptionButton?.subscribeButtonRenderer?.subscriberCountText).trim() || undefined;

  const tabs: AnyRecord[] = data.contents?.singleColumnBrowseResultsRenderer?.tabs ?? [];
  const sections: AnyRecord[] = tabs[0]?.tabRenderer?.content?.sectionListRenderer?.contents ?? [];

  const topSongs: Track[] = [];
  const albums: AlbumSummary[] = [];
  const singles: AlbumSummary[] = [];
  const relatedArtists: ArtistSummary[] = [];

  for (const sec of sections) {
    if (sec?.musicShelfRenderer) {
      for (const entry of sec.musicShelfRenderer.contents ?? []) {
        const parsed = parseResponsiveListItem(entry?.musicResponsiveListItemRenderer, 'songs');
        if (parsed?.kind === 'track') topSongs.push(parsed.item);
      }
    }
    if (sec?.musicCarouselShelfRenderer) {
      const shelfTitle = extractText(sec.musicCarouselShelfRenderer.header?.musicCarouselShelfBasicHeaderRenderer?.title).toLowerCase();
      for (const entry of sec.musicCarouselShelfRenderer.contents ?? []) {
        const parsed = parseTwoRowItem(entry?.musicTwoRowItemRenderer);
        if (!parsed) continue;
        if (parsed.kind === 'album') {
          if (shelfTitle.includes('single')) singles.push(parsed.item);
          else albums.push(parsed.item);
        } else if (parsed.kind === 'artist') {
          relatedArtists.push(parsed.item);
        }
      }
    }
  }

  return {
    id,
    name,
    description,
    subscribers,
    thumbnail: thumbnail || banner,
    banner: banner || thumbnail,
    topSongs,
    albums,
    singles,
    relatedArtists,
  };
}

export function parseAlbumDetail(data: unknown, id: string): AlbumDetail | null {
  if (!isObj(data)) return null;
  const header =
    data.header?.musicDetailHeaderRenderer ||
    data.contents?.twoColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents?.[0]?.musicResponsiveHeaderRenderer;

  if (!header) return null;
  const title = extractText(header.title).trim();
  if (!title) return null;

  const thumbnail = pickBestThumbnail(header.thumbnail);
  const subtitleRuns = header.subtitle?.runs ?? [];
  const strapRuns = header.straplineTextOne?.runs ?? [];
  const meta = parseRunsAsArtistsAndMeta([...strapRuns, { text: ' • ' }, ...subtitleRuns]);
  const secondSubtitle = extractText(header.secondSubtitle).trim();
  const description = extractText(header.description?.musicDescriptionShelfRenderer?.description ?? header.description).trim() || undefined;

  const sections: AnyRecord[] =
    data.contents?.twoColumnBrowseResultsRenderer?.secondaryContents?.sectionListRenderer?.contents ??
    data.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents ??
    [];

  const tracks: Track[] = [];
  for (const sec of sections) {
    const raw: AnyRecord[] = sec?.musicShelfRenderer?.contents ?? [];
    for (const entry of raw) {
      const parsed = parseResponsiveListItem(entry?.musicResponsiveListItemRenderer, 'songs');
      if (parsed?.kind === 'track') {
        tracks.push({
          ...parsed.item,
          thumbnail: parsed.item.thumbnail || thumbnail,
          artists: parsed.item.artists[0]?.name !== 'Unknown artist' ? parsed.item.artists : meta.artists,
          album: { name: title, id },
          year: meta.year,
        });
      }
    }
  }

  return {
    id,
    title,
    artists: meta.artists.length > 0 ? meta.artists : [{ name: 'Various artists' }],
    year: meta.year,
    description,
    thumbnail,
    durationText: secondSubtitle || undefined,
    trackCount: tracks.length,
    tracks,
  };
}

export function parsePlaylistDetail(data: unknown, id: string): PlaylistDetail | null {
  if (!isObj(data)) return null;
  const header =
    data.header?.musicDetailHeaderRenderer ||
    data.header?.musicEditablePlaylistDetailHeaderRenderer?.header?.musicDetailHeaderRenderer ||
    data.contents?.twoColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents?.[0]?.musicResponsiveHeaderRenderer;

  if (!header) return null;
  const title = extractText(header.title).trim();
  if (!title) return null;

  const thumbnail = pickBestThumbnail(header.thumbnail);
  const author = extractText(header.straplineTextOne || header.subtitle).trim() || undefined;
  const itemCount = extractText(header.secondSubtitle).trim() || undefined;
  const description = extractText(header.description?.musicDescriptionShelfRenderer?.description ?? header.description).trim() || undefined;

  const sections: AnyRecord[] =
    data.contents?.twoColumnBrowseResultsRenderer?.secondaryContents?.sectionListRenderer?.contents ??
    data.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents ??
    [];

  const tracks: Track[] = [];
  for (const sec of sections) {
    const raw: AnyRecord[] = sec?.musicPlaylistShelfRenderer?.contents ?? sec?.musicShelfRenderer?.contents ?? [];
    for (const entry of raw) {
      const parsed = parseResponsiveListItem(entry?.musicResponsiveListItemRenderer, 'songs');
      if (parsed?.kind === 'track') {
        tracks.push({
          ...parsed.item,
          thumbnail: parsed.item.thumbnail || thumbnail,
        });
      }
    }
  }

  return {
    id,
    title,
    description,
    author,
    thumbnail,
    itemCount,
    tracks,
    isLocal: false,
  };
}

export function parseNextQueue(data: unknown): Track[] {
  if (!isObj(data)) return [];
  const tabs: AnyRecord[] =
    data.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer?.watchNextTabbedResultsRenderer?.tabs ?? [];
  const contents: AnyRecord[] =
    tabs[0]?.tabRenderer?.content?.musicQueueRenderer?.content?.playlistPanelRenderer?.contents ?? [];

  const tracks: Track[] = [];
  for (const entry of contents) {
    const item = entry?.playlistPanelVideoRenderer;
    if (!item || typeof item.videoId !== 'string') continue;
    const title = extractText(item.title).trim();
    if (!title) continue;
    const meta = parseRunsAsArtistsAndMeta(item.longBylineText?.runs ?? item.shortBylineText?.runs ?? []);
    const durationText = extractText(item.lengthText).trim() || undefined;
    tracks.push({
      id: item.videoId,
      title,
      artists: meta.artists.length > 0 ? meta.artists : [{ name: 'Unknown artist' }],
      album: meta.album,
      durationText,
      durationSeconds: parseDurationText(durationText),
      thumbnail: pickBestThumbnail(item.thumbnail),
      type: 'song',
    });
  }
  return tracks;
}

export function parseSearchSuggestions(data: unknown): string[] {
  if (!isObj(data)) return [];
  const contents: AnyRecord[] = Array.isArray(data.contents) ? data.contents : [];
  const results: string[] = [];
  for (const sec of contents) {
    const suggestions: AnyRecord[] = sec?.searchSuggestionsSectionRenderer?.contents ?? [];
    for (const entry of suggestions) {
      const text = extractText(entry?.searchSuggestionRenderer?.suggestion).trim();
      if (text && !results.includes(text)) results.push(text);
    }
  }
  return results.slice(0, 10);
}
