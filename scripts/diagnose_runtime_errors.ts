import React from 'react';
import ReactDOMServer from 'react-dom/server';
import App from '../src/App';
import { UploadModal } from '../src/components/UploadModal';
import { CreatorStudioView } from '../src/components/CreatorStudioView';
import { UploadPageView } from '../src/components/UploadPageView';
import { MyVideosView } from '../src/components/MyVideosView';
import { VideoPlayerView } from '../src/components/VideoPlayerView';
import { INITIAL_USER, INITIAL_VIDEOS, INITIAL_CREATORS } from '../src/data/mockData';
import { I18nProvider } from '../src/i18n';

// Polyfill window / document if needed
if (typeof global.window === 'undefined') {
  (global as any).window = {
    scrollTo: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    localStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    },
    location: { href: 'http://localhost:3000' }
  };
}
if (typeof global.document === 'undefined') {
  (global as any).document = {
    createElement: () => ({ click: () => {} }),
    getElementById: () => null,
  };
}
if (typeof global.URL.createObjectURL === 'undefined') {
  global.URL.createObjectURL = () => 'blob:mock-url';
  global.URL.revokeObjectURL = () => {};
}

async function testComponent(name: string, fn: () => void) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
  } catch (err: any) {
    console.error(`[FAIL] ${name}:`, err.message || err);
    if (err.stack) console.error(err.stack);
  }
}

async function run() {
  console.log('Testing React component renders...');

  await testComponent('App initial render', () => {
    ReactDOMServer.renderToString(
      React.createElement(I18nProvider, null, React.createElement(App))
    );
  });

  await testComponent('UploadModal isOpen=false', () => {
    ReactDOMServer.renderToString(
      React.createElement(UploadModal, {
        isOpen: false,
        onClose: () => {},
        onVideoPublished: () => {},
        user: INITIAL_USER
      })
    );
  });

  await testComponent('UploadModal isOpen=true', () => {
    ReactDOMServer.renderToString(
      React.createElement(UploadModal, {
        isOpen: true,
        onClose: () => {},
        onVideoPublished: () => {},
        user: INITIAL_USER
      })
    );
  });

  await testComponent('CreatorStudioView render', () => {
    ReactDOMServer.renderToString(
      React.createElement(CreatorStudioView, {
        user: INITIAL_USER,
        onNavigateTab: () => {},
        onOpenUpload: () => {},
        onWatchVideo: () => {},
        onStartEditVideo: () => {},
      })
    );
  });

  await testComponent('UploadPageView render', () => {
    ReactDOMServer.renderToString(
      React.createElement(UploadPageView, {
        user: INITIAL_USER,
        onVideoPublished: () => {},
        onNavigateTab: () => {}
      })
    );
  });

  await testComponent('MyVideosView render', () => {
    ReactDOMServer.renderToString(
      React.createElement(MyVideosView, {
        user: INITIAL_USER,
        onNavigateTab: () => {},
        onOpenUpload: () => {},
        onWatchVideo: () => {},
        onStartEditVideo: () => {}
      })
    );
  });

  await testComponent('VideoPlayerView render', () => {
    ReactDOMServer.renderToString(
      React.createElement(VideoPlayerView, {
        video: INITIAL_VIDEOS[0],
        allVideos: INITIAL_VIDEOS,
        user: INITIAL_USER,
        onWatchVideo: () => {},
        onBack: () => {},
        onLikeVideo: () => {},
        onSaveVideo: () => {},
        onSubscribeCreator: () => {},
        onAddComment: () => {},
        onLikeComment: () => {}
      })
    );
  });
}

run();
