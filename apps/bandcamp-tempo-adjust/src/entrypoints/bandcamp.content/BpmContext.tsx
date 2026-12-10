import produce from 'immer';
import React, { createContext, useReducer, useState } from 'react';
import browser from 'webextension-polyfill';
import { analyzeAudio } from '../../utils/analyzeAudio';
import type { TrackInfoByUrl as TrackInfoStore } from '~/types';
import { hasAllPermissions } from '../../utils/hasAllPermissions';
import {
  recordBpmDetection,
  stopSupportPrompts,
} from '../../utils/supportPrompt';
import useAudio from './AudioStore';

type AudioStateContext = {
  reloadCurrentBpm: () => void;
  loadCurrentBpm: () => void;
  loadBpms: () => void;
  setTrackBpm: (options: { bpm: number; url: string }) => void;
  trackInfoState: PageState;
  supportPromptDue: boolean;
  dismissSupportPrompt: () => void;
};

type BpmProviderProps = {
  children: React.ReactNode;
  initialTrackInfoStore: TrackInfoStore;
};

const AudioContext = createContext<AudioStateContext | undefined>(undefined);

interface BpmLoadStartAction {
  type: 'BPM_LOAD_START';
  url: string;
}

interface BpmLoadErrorAction {
  type: 'BPM_LOAD_ERROR';
  url: string;
}

interface BpmLoadSuccessAction {
  type: 'BPM_LOAD_SUCCESS';
  url: string;
  bpm: number;
}

type TrackReducerAction =
  | BpmLoadSuccessAction
  | BpmLoadErrorAction
  | BpmLoadStartAction;

interface PageState {
  currTrackUrl?: string;
  trackInfoStore: TrackInfoStore;
}

const trackStateReducer = produce(
  (state: PageState, action: TrackReducerAction) => {
    const type = action.type;
    switch (type) {
      case 'BPM_LOAD_START': {
        const { url } = action;
        if (!state.trackInfoStore || !state.trackInfoStore[url]) {
          throw new Error(
            'Tried to load a bpm before initializing trackInfoByUrl state'
          );
        }

        state.trackInfoStore[url].loading = true;
        state.trackInfoStore[url].error = false;
        break;
      }
      case 'BPM_LOAD_SUCCESS': {
        const { url, bpm } = action;
        if (!state.trackInfoStore || !state.trackInfoStore[url]) {
          console.log(
            'Ignoring BPM_LOAD_SUCCESS - Tried to load a bpm before initializing trackInfoByUrl state'
          );
          return;
        }

        state.trackInfoStore[url].bpm = bpm;
        state.trackInfoStore[url].loading = false;
        state.trackInfoStore[url].error = false;

        browser.storage.local.set({ [url]: { bpm } });
        break;
      }
      case 'BPM_LOAD_ERROR': {
        const { url } = action;
        if (!state.trackInfoStore || !state.trackInfoStore[url]) {
          console.log(
            'Ignoring BPM_LOAD_ERROR - Tried to load a bpm before initializing trackInfoByUrl state'
          );
          return;
        }

        state.trackInfoStore[url].error = true;
        state.trackInfoStore[url].loading = false;
        break;
      }
    }
  }
);

function BpmProvider({ children, initialTrackInfoStore }: BpmProviderProps) {
  const [trackInfoState, dispatch] = useReducer(trackStateReducer, {
    trackInfoStore: initialTrackInfoStore,
  });
  const currTrackUrl = useAudio(({ currTrackUrl }) => currTrackUrl);
  const [supportPromptDue, setSupportPromptDue] = useState(false);

  // Only "Detect BPM" clicks count towards the support prompt, not
  // re-analyzing or tapping a BPM in. A storage failure just means no prompt.
  const countDetection = () => {
    recordBpmDetection()
      .then((due) => due && setSupportPromptDue(true))
      .catch((error) => console.log('Could not count the detection', error));
  };

  const loadBpms = React.useCallback(async () => {
    const hasAllPermissionsResponse = await hasAllPermissions();
    if (!hasAllPermissionsResponse) {
      browser.runtime.sendMessage({ action: 'openOptions' });
      return;
    }
    countDetection();

    Object.values(trackInfoState.trackInfoStore).forEach(
      (track) =>
        !track.bpm && dispatch({ type: 'BPM_LOAD_START', url: track.url })
    );

    Object.values(trackInfoState.trackInfoStore).forEach((track) => {
      const onError = (reason: string) => {
        dispatch({ type: 'BPM_LOAD_ERROR', url: track.url });
        console.error('Error loading bpm', track.url, reason);
      };
      if (!track.bpm) {
        analyzeAudio(track.audioPath)
          .then((resolvedBpm) => {
            dispatch({
              type: 'BPM_LOAD_SUCCESS',
              url: track.url,
              bpm: resolvedBpm,
            });
          })
          .catch(onError);
      }
    });
  }, [trackInfoState.trackInfoStore]);

  const loadBpm = (url: string) => {
    const track = trackInfoState.trackInfoStore[url];
    if (!track) {
      console.error('Tried to load a bpm for an unknown track', url);
      return;
    }
    dispatch({ type: 'BPM_LOAD_START', url });
    const onError = (reason: string) => {
      dispatch({ type: 'BPM_LOAD_ERROR', url: url });
      console.error('Error loading bpm', url, reason);
    };
    analyzeAudio(track.audioPath)
      .then((resolvedBpm) => {
        dispatch({
          type: 'BPM_LOAD_SUCCESS',
          url,
          bpm: resolvedBpm,
        });
      })
      .catch(onError);
  };

  const value: AudioStateContext = {
    trackInfoState,
    reloadCurrentBpm: () => {
      const url = currTrackUrl;
      if (url) {
        loadBpm(url);
      }
    },
    loadCurrentBpm: async () => {
      const url = currTrackUrl;
      if (!url) {
        return;
      }
      if (!(await hasAllPermissions())) {
        browser.runtime.sendMessage({ action: 'openOptions' });
        return;
      }
      countDetection();
      loadBpm(url);
    },
    loadBpms,
    setTrackBpm: ({ bpm, url }) => {
      if (!bpm || !url) {
        return;
      }
      dispatch({ type: 'BPM_LOAD_SUCCESS', url, bpm });
    },
    supportPromptDue,
    dismissSupportPrompt: () => {
      setSupportPromptDue(false);
      stopSupportPrompts().catch((error) =>
        console.log('Could not save the support prompt dismissal', error)
      );
    },
  };

  return (
    <AudioContext.Provider value={value}>{children}</AudioContext.Provider>
  );
}

function useBpm() {
  const context = React.useContext(AudioContext);
  if (context === undefined) {
    throw new Error('useBpm must be used within a BpmProvider');
  }
  return context;
}

export { BpmProvider, useBpm };
