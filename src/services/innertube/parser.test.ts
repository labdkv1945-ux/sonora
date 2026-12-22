import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNextQueue, parseSearchResponse, parseSearchSuggestions } from './parser';

test('parseSearchResponse extracts song tracks from musicShelfRenderer', () => {
  const mock = {
    contents: {
      tabbedSearchResultsRenderer: {
        tabs: [
          {
            tabRenderer: {
              content: {
                sectionListRenderer: {
                  contents: [
                    {
                      musicShelfRenderer: {
                        title: { runs: [{ text: 'Songs' }] },
                        contents: [
                          {
                            musicResponsiveListItemRenderer: {
                              flexColumns: [
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: {
                                      runs: [
                                        {
                                          text: 'Midnight Echo',
                                          navigationEndpoint: { watchEndpoint: { videoId: 'abc123def45' } },
                                        },
                                      ],
                                    },
                                  },
                                },
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: {
                                      runs: [
                                        { text: 'Song' },
                                        { text: ' • ' },
                                        {
                                          text: 'Sample Artist',
                                          navigationEndpoint: {
                                            browseEndpoint: {
                                              browseId: 'UC123456',
                                              browseEndpointContextSupportedConfigs: {
                                                browseEndpointContextMusicConfig: { pageType: 'MUSIC_PAGE_TYPE_ARTIST' },
                                              },
                                            },
                                          },
                                        },
                                        { text: ' • ' },
                                        { text: '3:42' },
                                      ],
                                    },
                                  },
                                },
                              ],
                              thumbnail: {
                                musicThumbnailRenderer: {
                                  thumbnail: {
                                    thumbnails: [{ url: '//lh3.googleusercontent.com/art', width: 240, height: 240 }],
                                  },
                                },
                              },
                            },
                          },
                        ],
                      },
                    },
                  ],
                },
              },
            },
          },
        ],
      },
    },
  };

  const result = parseSearchResponse(mock, 'songs');
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].kind, 'track');
  if (result.items[0].kind === 'track') {
    assert.equal(result.items[0].item.id, 'abc123def45');
    assert.equal(result.items[0].item.title, 'Midnight Echo');
    assert.equal(result.items[0].item.artists[0].name, 'Sample Artist');
    assert.equal(result.items[0].item.durationSeconds, 222);
    assert.equal(result.items[0].item.thumbnail, 'https://lh3.googleusercontent.com/art');
  }
});

test('parseSearchSuggestions deduplicates suggestion text', () => {
  const data = {
    contents: [
      {
        searchSuggestionsSectionRenderer: {
          contents: [
            { searchSuggestionRenderer: { suggestion: { runs: [{ text: 'ambient' }] } } },
            { searchSuggestionRenderer: { suggestion: { runs: [{ text: 'ambient' }] } } },
            { searchSuggestionRenderer: { suggestion: { runs: [{ text: 'ambient jazz' }] } } },
          ],
        },
      },
    ],
  };
  assert.deepEqual(parseSearchSuggestions(data), ['ambient', 'ambient jazz']);
});

test('parseNextQueue parses playlistPanelVideoRenderer tracks', () => {
  const data = {
    contents: {
      singleColumnMusicWatchNextResultsRenderer: {
        tabbedRenderer: {
          watchNextTabbedResultsRenderer: {
            tabs: [
              {
                tabRenderer: {
                  content: {
                    musicQueueRenderer: {
                      content: {
                        playlistPanelRenderer: {
                          contents: [
                            {
                              playlistPanelVideoRenderer: {
                                videoId: 'vid999888',
                                title: { runs: [{ text: 'Next Up' }] },
                                shortBylineText: { runs: [{ text: 'Composer' }] },
                                lengthText: { runs: [{ text: '4:10' }] },
                                thumbnail: { thumbnails: [{ url: 'https://example.com/t.jpg', width: 120, height: 120 }] },
                              },
                            },
                          ],
                        },
                      },
                    },
                  },
                },
              },
            ],
          },
        },
      },
    },
  };
  const tracks = parseNextQueue(data);
  assert.equal(tracks.length, 1);
  assert.equal(tracks[0].durationSeconds, 250);
  assert.equal(tracks[0].title, 'Next Up');
});

test('parseSearchResponse inherits artist from card shelf and parses itemSectionRenderer', () => {
  const data = {
    contents: {
      tabbedSearchResultsRenderer: {
        tabs: [
          {
            tabRenderer: {
              content: {
                sectionListRenderer: {
                  contents: [
                    {
                      musicCardShelfRenderer: {
                        title: {
                          runs: [
                            {
                              text: 'Khruangbin',
                              navigationEndpoint: {
                                browseEndpoint: {
                                  browseId: 'UCW2SLx',
                                  browseEndpointContextSupportedConfigs: {
                                    browseEndpointContextMusicConfig: { pageType: 'MUSIC_PAGE_TYPE_ARTIST' },
                                  },
                                },
                              },
                            },
                          ],
                        },
                        subtitle: { runs: [{ text: 'Artist' }] },
                        contents: [
                          {
                            musicResponsiveListItemRenderer: {
                              flexColumns: [
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'B-Side', navigationEndpoint: { watchEndpoint: { videoId: 'XBrglpStGbI' } } }] },
                                  },
                                },
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'Song' }, { text: ' • ' }, { text: '4:35' }] },
                                  },
                                },
                              ],
                            },
                          },
                        ],
                      },
                    },
                    {
                      itemSectionRenderer: {
                        contents: [
                          {
                            musicResponsiveListItemRenderer: {
                              flexColumns: [
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'The Universe Smiles Upon You' }] },
                                  },
                                },
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: {
                                      runs: [
                                        { text: 'Album' },
                                        { text: ' • ' },
                                        { text: 'Khruangbin' },
                                        { text: ' • ' },
                                        { text: '2015' },
                                      ],
                                    },
                                  },
                                },
                              ],
                              navigationEndpoint: {
                                browseEndpoint: {
                                  browseId: 'MPREb_12345',
                                  browseEndpointContextSupportedConfigs: {
                                    browseEndpointContextMusicConfig: { pageType: 'MUSIC_PAGE_TYPE_ALBUM' },
                                  },
                                },
                              },
                            },
                          },
                        ],
                      },
                    },
                  ],
                },
              },
            },
          },
        ],
      },
    },
  };

  const res = parseSearchResponse(data, 'all');
  const bside = res.items.find((i) => i.kind === 'track' && i.item.title === 'B-Side');
  assert.ok(bside && bside.kind === 'track');
  assert.equal(bside.item.artists[0].name, 'Khruangbin');

  const album = res.items.find((i) => i.kind === 'album');
  assert.ok(album && album.kind === 'album');
  assert.equal(album.item.title, 'The Universe Smiles Upon You');
  assert.equal(album.item.year, '2015');
});
