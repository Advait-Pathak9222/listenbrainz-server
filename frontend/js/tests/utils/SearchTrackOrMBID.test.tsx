import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import GlobalAppContext, {
  defaultGlobalContext,
} from "../../src/utils/GlobalAppContext";
import SearchTrackOrMBID from "../../src/utils/SearchTrackOrMBID";

const liveId = "bf000000-0000-4000-8000-000000000001";
const studioId = "bf000000-0000-4000-8000-000000000002";
const studioReleaseId = "bf000000-0000-4000-8000-000000000004";
const artistCredit = [
  { name: "Fixture Artist", joinphrase: " & " },
  { name: "Guest Artist" },
];

function searchMusicBrainz(recordings: unknown[]) {
  const recordingLookup = jest
    .spyOn(defaultGlobalContext.APIService, "recordingLookup")
    .mockResolvedValue({ recordings } as TrackTypeSearchResult);
  const onSelectRecording = jest.fn();

  render(
    <GlobalAppContext.Provider value={defaultGlobalContext}>
      <SearchTrackOrMBID
        autofocus={false}
        expectedPayload="trackmetadata"
        onSelectRecording={onSelectRecording}
        searchMusicBrainz
      />
    </GlobalAppContext.Provider>
  );
  const input = screen.getByRole("searchbox");
  fireEvent.change(input, { target: { value: "Test recording" } });
  return { input, onSelectRecording, recordingLookup };
}

afterEach(() => {
  jest.restoreAllMocks();
});

test("distinguishes versions and selects the recording by its ID", async () => {
  const { onSelectRecording, recordingLookup } = searchMusicBrainz([
    {
      title: "Test recording",
      id: liveId,
      disambiguation: "live",
      "artist-credit": artistCredit,
    },
    {
      title: "Test recording",
      id: studioId,
      disambiguation: "studio",
      "artist-credit": artistCredit,
      releases: [{ id: studioReleaseId, title: "Studio Sessions" }],
    },
  ]);

  const list = await screen.findByRole("listbox", undefined, { timeout: 5000 });
  expect(recordingLookup).toHaveBeenCalledWith("Test recording", 0, 10);
  expect(
    within(list).getByRole("option", {
      name: "Test recording (live) - Fixture Artist & Guest Artist",
    })
  ).toHaveValue(liveId);
  expect(
    within(list).getByRole("option", {
      name: "Test recording (studio) - Fixture Artist & Guest Artist",
    })
  ).toHaveValue(studioId);

  fireEvent.change(list, { target: { value: studioId } });
  expect(onSelectRecording).toHaveBeenCalledWith({
    additional_info: {
      recording_mbid: studioId,
      release_mbid: studioReleaseId,
    },
    artist_name: "Fixture Artist & Guest Artist",
    track_name: "Test recording",
    release_name: "Studio Sessions",
  });
});

test("allows keyboard selection of a standalone recording without a comment", async () => {
  const { input, onSelectRecording } = searchMusicBrainz([
    {
      title: "Test recording",
      id: liveId,
      disambiguation: " ",
      "artist-credit": artistCredit,
    },
  ]);
  const list = await screen.findByRole("listbox", undefined, { timeout: 5000 });
  const option = within(list).getByRole("option", {
    name: "Test recording - Fixture Artist & Guest Artist",
  });
  expect(option).toHaveValue(liveId);
  Object.defineProperty(option, "scrollIntoView", { value: jest.fn() });

  fireEvent.keyDown(input, { key: "ArrowDown" });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(onSelectRecording).toHaveBeenCalledWith({
    additional_info: { recording_mbid: liveId, release_mbid: undefined },
    artist_name: "Fixture Artist & Guest Artist",
    track_name: "Test recording",
    release_name: undefined,
  });
});
