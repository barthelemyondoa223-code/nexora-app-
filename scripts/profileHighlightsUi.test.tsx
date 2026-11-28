import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createRoot } from 'react-dom/client';
import * as React from 'react';
import { JSDOM } from 'jsdom';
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

test('upload modal works without any pre-existing public post and displays server validation failures',async()=>{
  const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'http://localhost/',pretendToBeVisual:true});
  const keys=['window','document','HTMLElement','Node','navigator','getComputedStyle','IS_REACT_ACT_ENVIRONMENT'];
  const previous=new Map(keys.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  Object.defineProperty(globalThis,'window',{configurable:true,value:dom.window});
  Object.defineProperty(globalThis,'document',{configurable:true,value:dom.window.document});
  Object.defineProperty(globalThis,'HTMLElement',{configurable:true,value:dom.window.HTMLElement});
  Object.defineProperty(globalThis,'Node',{configurable:true,value:dom.window.Node});
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:dom.window.navigator});
  Object.defineProperty(globalThis,'getComputedStyle',{configurable:true,value:dom.window.getComputedStyle.bind(dom.window)});
  Object.defineProperty(globalThis,'IS_REACT_ACT_ENVIRONMENT',{configurable:true,value:true});
  Object.defineProperty(dom.window.document,'documentMode',{configurable:true,value:11});
  Object.assign(dom.window.HTMLElement.prototype,{attachEvent(){},detachEvent(){}});
  const container=dom.window.document.getElementById('root')!;
  const root=createRoot(container);
  try{
    await act(async()=>{
      root.render(<ProfileHighlightModal posts={[]} saving={false} serverError="Vidéo trop longue" onSave={()=>{}} onClose={()=>{}}/>);
    });
    const markup=dom.window.document.body.innerHTML;
    assert.match(markup,/role="dialog"/);
    assert.match(markup,/type="file"/);
    assert.match(markup,/60 secondes max/);
    assert.match(markup,/Publier le temps fort/);
    assert.match(markup,/Vidéo trop longue/);
  }finally{
    await act(async()=>root.unmount());
    dom.window.close();
    for(const [key,descriptor]of previous){
      if(descriptor)Object.defineProperty(globalThis,key,descriptor);
      else Reflect.deleteProperty(globalThis,key);
    }
  }
});

test('fullscreen player renders uploaded photos, videos, and legacy text highlights',()=>{
  const player=(item:ProfileHighlight)=>renderToStaticMarkup(<ProfileHighlightViewer items={[item]} index={0} onClose={()=>{}} onChange={()=>{}}/>);
  assert.match(player(image),/role="dialog"/);
  assert.match(player(image),/<img[^>]*src="\/uploads\/fixture.png"/);
  assert.match(player(video),/<video[^>]*controls/);
  assert.match(player(video),/Fermer le temps fort/);
  assert.match(player({...image,postId:'legacy',mediaType:'text',mediaUrl:null,coverUrl:null,caption:'Ancienne publication'}),/Ancienne publication/);
});
