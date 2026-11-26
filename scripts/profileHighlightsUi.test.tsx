import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import ProfileHighlightCover from '../src/components/ProfileHighlightCover';
import ProfileHighlightModal from '../src/components/ProfileHighlightModal';
import ProfileHighlightViewer from '../src/components/ProfileHighlightViewer';
import type { ProfileHighlight } from '../src/lib/socialApi';

// Vite supplies the JSX runtime in the app; the standalone TSX runner uses classic JSX.
(globalThis as typeof globalThis & { React:typeof React }).React=React;

const image:ProfileHighlight={
  id:'image',title:'Souvenir',postId:null,mediaType:'image',
  mediaUrl:'/uploads/fixture.png',coverUrl:'/uploads/fixture.png',caption:'Mon souvenir',
};
const video:ProfileHighlight={
  ...image,id:'video',mediaType:'video',mediaUrl:'/uploads/fixture.mp4',coverUrl:null,
};

test('circular covers use images for photos and video elements for clips without posters',()=>{
  const photoMarkup=renderToStaticMarkup(<ProfileHighlightCover highlight={image}/>);
  assert.match(photoMarkup,/<img/);
  assert.match(photoMarkup,/rounded-full/);
  const videoMarkup=renderToStaticMarkup(<ProfileHighlightCover highlight={video}/>);
  assert.match(videoMarkup,/<video/);
  assert.doesNotMatch(videoMarkup,/<img/);
  // Also defend against an older response that used a video URL as its cover.
  assert.doesNotMatch(renderToStaticMarkup(<ProfileHighlightCover highlight={{...video,coverUrl:video.mediaUrl}}/>),/<img/);
});

test('upload modal works without any pre-existing public post and displays server validation failures',()=>{
  const markup=renderToStaticMarkup(<ProfileHighlightModal posts={[]} saving={false} serverError="Vidéo trop longue" onSave={()=>{}} onClose={()=>{}}/>);
  assert.match(markup,/role="dialog"/);
  assert.match(markup,/type="file"/);
  assert.match(markup,/60 secondes maximum/);
  assert.match(markup,/Ajouter au profil/);
  assert.match(markup,/Vidéo trop longue/);
});

test('fullscreen player renders uploaded photos, videos, and legacy text highlights',()=>{
  const player=(item:ProfileHighlight)=>renderToStaticMarkup(<ProfileHighlightViewer items={[item]} index={0} onClose={()=>{}} onChange={()=>{}}/>);
  assert.match(player(image),/role="dialog"/);
  assert.match(player(image),/<img[^>]*src="\/uploads\/fixture.png"/);
  assert.match(player(video),/<video[^>]*controls/);
  assert.match(player(video),/Fermer le temps fort/);
  assert.match(player({...image,postId:'legacy',mediaType:'text',mediaUrl:null,coverUrl:null,caption:'Ancienne publication'}),/Ancienne publication/);
});
