/**
 * The page: menus, the loop, and the wiring between the two.
 *
 * Everything below is a shell round two calls. `step(state, mask)` advances the
 * world by exactly one sixtieth of a second, and `renderer.draw(state)` puts it
 * on the screen. The loop runs the first as many times as real time says it
 * should have run and the second once, which is what keeps a run on a slow
 * machine the same run as on a fast one - it drops frames, never ticks. A time
 * on the board has to mean the same thing on every machine that set it, and a
 * simulation that ran in variable steps would not manage that for ten seconds.
 *
 * The menu is HTML because a menu should be: it has text you can select, buttons
 * a screen reader can find, and a table of times. The game is a canvas because
 * it has to be. Behind the menu a race is already going on with nobody watching
 * it, which is the oldest trick a coin-op ever pulled and still the best
 * argument for pressing start.
 */

import { Sound } from './audio.js';
import { boardFor } from './config.js';
import { GRIP, MODES, TIERS, WINGS, topSpeedWith } from './constants.js';
import { Highscores, levelOf, makeId, NAME_LENGTH, placeOf } from './highscores.js';
import { bestPosted, keepOwn, ownBest, postGhost } from './ghosts.js';
import { pack, unpack } from './game/ghost.js';
import {
  ACTIONS, activeDriveAliases, InputDevices, keyLabel, loadBindings, PRESETS, rebindAction, saveBindings, selectedPracticePad,
} from './input.js';
import { NameEntry } from './nameEntry.js';
import { Renderer } from './render/renderer.js';
import { wireRallyGarage } from './rally-garage.js';
import { DriftGPU } from './render/mimir/drift-gpu.js';
import { wireRcPanel } from './rc-panel.js';
import { wireGraphics } from './graphics-settings.js';
import {basinDriftCue, DRIFT, freshDrift, driftResult, driftHudCallout } from './game/drift.js';
import { driftCourse, freshIceKart } from './game/ice-kart.js';
import {SLALOM,startSlalom,stepSlalom,slalomHUD,slalomResult} from './game/offset-slalom.js';
import {RELAY,relayUsesRift,riftCutCourse,startBasinRelay,cleanRelayReference,stepBasinRelay,relayHUD,relayResult,relayBrief} from './game/basin-relay.js';
import {newLinkedBanks,observeLinkedBanks,linkedBankCue} from './game/linked-banks.js';
import { JET_EXIT,startJetExit,stepJetExit,jetExitHUD,jetExitResult } from './game/jet-exit.js';
import { CATCH,startCoastCatch,stepCoastCatch,coastCatchHUD,coastCatchResult } from './game/coast-catch.js';
import { BOX,JET_BOX,startBrakeBox,stepBrakeBox,brakeBoxHUD,brakeBoxResult } from './game/brake-box.js';
import { REVERSAL, startReversal, stepReversal, reversalHUD, reversalResult } from './game/reversal-lab.js';
import { SWEEPER, startSweeper, stepSweeper, sweeperHUD, sweeperResult } from './game/sweeper-trial.js';
import { fixedClassicTune, holdHandbrakeByDefault, initialRoadHandling, rcResult } from './game/rc-tuning.js';
import { NITRO } from './game/ice-kart.js';
import { isPracticeShiftJet, JetKeys } from './game/jet-keys.js';
import { ROAD_MODES, ROAD_SLOTS, roadModeAvailable, setRoadMode } from './game/road-modes.js';
import { DEFAULT_ROAD_KEYS, ROAD_KEY_OPTIONS, assignRoadKey, loadRoadKeys,
  resolveRoadKeys, roadKeyLabel, roadSlotEvent, saveRoadKeys, basinXKey } from './game/road-keys.js';
import { finalTicks, formatTime, lapOf, ordinal, player, ROUTES } from './game/state.js';
import { driveLine, makeRace, step } from './game/sim.js';
import { isTouchDevice, TouchControls } from './touch.js';

const PRACTICE_PAD = Object.freeze({ jet: NITRO, handbrake: DRIFT });

const TICK_MS = 1000 / 60;

let canvas = document.getElementById('screen');
const gpuStatus = document.getElementById('gpuStatus');
let graphics = null;
let canvasClaimed = false;
try {
  if (new URLSearchParams(location.search).get('gpu') !== 'off') {
    graphics = await DriftGPU.open(canvas, () => { canvasClaimed = true; });
  }
} catch (error) {
  console.warn('Polydrift WebGPU:', error.message);
  gpuStatus.textContent = 'WebGL fallback · ' + error.message;
  if (canvasClaimed) {
    // Canvas context type is permanent even after unconfigure. Swap before any
    // gameplay listeners are installed; cloning keeps sizing, ID and focusability.
    const replacement = canvas.cloneNode(false);
    canvas.replaceWith(replacement);
    canvas = replacement;
  }
}
if (graphics) gpuStatus.textContent = 'WebGPU / XenoField depth, clouds and plasma';
else if (!gpuStatus.textContent.startsWith('WebGL fallback')) gpuStatus.textContent = 'WebGL fallback · requested in URL';
const renderer = new Renderer(canvas, document.getElementById('hud'), graphics);
const garage=wireRallyGarage();
const rcTune=wireRcPanel(preset=>{
  if(game.state?.rc){game.state.rc=preset;if(game.paused)renderer.draw(game.state);}
});
const driftHUD = document.getElementById('driftHud');
const roadHUD=document.getElementById('roadModeHud');
const roadStart=document.getElementById('roadModeStart');
function chooseRoadMode(mode){
 if(!game.playing||game.paused||!game.state?.drift)return;
 const state=game.state;
 if(setRoadMode(state,mode)){
   const change=state.drift.modeChanges.at(-1);
   change.atGrid=state.lights>0;
   change.distance=Math.round(Math.max(0,player(state).s));
   renderDriftHUD(state);
 }
}
roadHUD.addEventListener('click',e=>{
 const button=e.target.closest('[data-road-mode]');
 if(button){chooseRoadMode(button.dataset.roadMode);canvas.focus();}
});
const visuals=wireGraphics({graphics,query:new URLSearchParams(location.search),onChange(){
  if(game.paused&&game.state){graphics.astraRace=false;renderer.draw(game.state);}
}});
const handKeys = new Set();
const jetKeys=new JetKeys();
const boundAction=code=>ACTIONS.find(action=>bindings[0][action]===code);
const practiceShiftJet=code=>isPracticeShiftJet(code,boundAction(code));
function heldTouchAction(button) {
  let owner = null;
  const clear = () => {
    const pointer = owner;
    owner = null;
    button.classList.remove('pressed');
    if (pointer !== null && button.hasPointerCapture(pointer)) button.releasePointerCapture(pointer);
  };
  button.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (owner !== null || !game.playing || game.paused || !game.state?.drift) return;
    button.setPointerCapture(e.pointerId);
    owner = e.pointerId;
    button.classList.add('pressed');
  });
  for (const type of ['pointerup', 'lostpointercapture', 'pointercancel']) {
    button.addEventListener(type, e => {
      if (e.pointerId === owner) clear();
    });
  }
  return { get active() { return owner !== null; }, clear };
}
const jetPad = document.getElementById('btnJet');
const driftPad = document.getElementById('btnDrift');
const touchJet = heldTouchAction(jetPad);
const touchHand = heldTouchAction(driftPad);
function clearTouchActions() { touchHand.clear(); touchJet.clear(); }
window.addEventListener('blur', () => { handKeys.clear(); jetKeys.clear(); clearTouchActions(); touch.reset(); });
window.addEventListener('keydown', e => {
  if(visuals.modal.open||rcTune.panel.open||['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName))return;
  const bound=boundAction(e.code);
  if(game.playing&&!game.paused&&game.state?.drift&&jetKeys.press(e,!bound,isPracticeShiftJet(e.code,bound))){
    e.preventDefault();
    return;
  }
  if (e.code==='Space' && (!bound || bound==='fire')) handKeys.add(e.code);
  if(bound || Object.hasOwn(activeDriveAliases(bindings[0]),e.code))return;
  if(game.playing&&!game.paused&&game.state?.drift){
    const slot=roadSlotEvent(e,roadKeys);
    const experiment=game.state.drift.xLab?basinXKey(roadKeys,driveCodes()):null;
    const requested=ROAD_SLOTS[slot]??(experiment&&roadSlotEvent(e,[experiment])===0?'x':null);
    if(requested&&(requested!=='drift'||game.state.drift.driftPractice)){
      e.preventDefault();
      chooseRoadMode(requested);
      return;
    }
  }
  if(!e.repeat&&e.code==='KeyV')visuals.toggle('waves');
  if(!e.repeat&&e.code==='KeyB')visuals.toggle('backdrop');
  if (!e.repeat && e.code==='KeyR' && retryPractice()) e.preventDefault();
  if(!e.repeat&&e.code==='KeyF')visuals.toggle('atmosphere');
  // Observe frame pacing without stealing a configured driving or road-mode key.
  if(!e.defaultPrevented&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.code==='KeyM'){
    game.meter = !game.meter;
    e.preventDefault();
  }
});
window.addEventListener('keyup', e => {
  handKeys.delete(e.code);
  jetKeys.release(e.code);
});
const sound = new Sound();
const highscores = new Highscores();

// Its own key, like the score board: the other four games are on this domain
// and one key would mean rebinding here silently rebinding a game of football.
const BINDINGS_KEY = 'polydrift.bindings.v1';

/**
 * What the keys do before anybody has said otherwise.
 *
 * The shared input module defaults its first slot to W A S D, which is right for
 * the four games that seat two people at one keyboard. This one seats one, and
 * one person driving one car reaches for the arrows. So an untouched browser
 * gets the arrow preset, and a browser that has been to the controls screen gets
 * whatever it chose - the check is for the stored bindings, not for their value,
 * or changing your mind back to W A S D would be overruled on the next visit.
 */
function firstBindings() {
  let saved = null;
  try {
    saved = globalThis.localStorage?.getItem(BINDINGS_KEY);
  } catch { /* private mode: there is nothing stored and nothing to read */ }
  const out = loadBindings(BINDINGS_KEY);
  if (!saved) out[0] = { ...PRESETS.find((p) => p.key === 'arrows').bindings };
  return out;
}

const bindings = firstBindings();
const driveCodes=()=>[...Object.values(bindings[0]),...Object.keys(activeDriveAliases(bindings[0]))];
const roadStorage=()=>{try{return globalThis.localStorage;}catch{return null;}};
let roadKeys=loadRoadKeys(roadStorage(),driveCodes());
const input = new InputDevices(bindings, { drivingAliases: true });
input.attach(window);

const touch = new TouchControls();
touch.attach({
  root: document.getElementById('touch'),
  stick: document.getElementById('stick'),
  knob: document.getElementById('knob'),
  kick: document.getElementById('btnFire'),
  swap: document.getElementById('btnPod'),
});
input.touch = touch;

const menu = document.getElementById('menu');
const pauseBox = document.getElementById('pause');
const overBox = document.getElementById('gameover');
const hiscoreBox = document.getElementById('hiscore');

let mode = new URLSearchParams(location.search).has('rc') ? 'rc' : 'drift';
let route = 'pass';
const venue = document.getElementById('driftVenue');
if(new URLSearchParams(location.search).has('classic'))venue.value='classic';
let tier = 'normal';
let dusk = false;
let wing = 'mid';

const game = {
  state: null,
  playing: false,
  paused: false,
  acc: 0,
  last: 0,
  demo: null,
};

// --- The loop ----------------------------------------------------------------

/**
 * One animation frame: as many ticks as the clock owes, then one picture.
 *
 * The cap on the debt matters. A tab that was in the background for a minute
 * comes back owing three and a half thousand ticks, and running them would
 * freeze the page for a second and then kill you at a corner you never saw.
 * Time missed while nobody was looking is simply forgiven.
 */
let lastPracticePad = null;
let reversalReference = null;
function pollPracticePad() {
  const resultOpen=!game.playing&&!overBox.classList.contains('hidden');
  if ((!game.playing&&!resultOpen) || !game.state?.drift || document.hidden) {
    lastPracticePad = null;
    return;
  }
  const pad = selectedPracticePad(navigator.getGamepads?.());
  if (!pad) { lastPracticePad = null; return; }
  const held=!!pad.buttons[9]?.pressed, swap=!!pad.buttons[3]?.pressed;
  const next=!!pad.buttons[4]?.pressed, previous=!!pad.buttons[2]?.pressed;
  const retry=!!pad.buttons[8]?.pressed;
  const same=lastPracticePad?.index===pad.index&&lastPracticePad.id===pad.id;
  const pressed=same&&!lastPracticePad.held&&held;
  const retryPressed=same&&!lastPracticePad.retry&&retry;
  const swapPressed=same&&!lastPracticePad.swap&&swap;
  const nextPressed=same&&!lastPracticePad.next&&next;
  const previousPressed=same&&!lastPracticePad.previous&&previous;
  lastPracticePad={index:pad.index,id:pad.id,held,swap,next,previous,retry};
  if(document.querySelector('dialog[open]'))return;
  if(pressed&&!resultOpen){togglePause();return;}
  if(retryPressed&&!held&&(game.paused||resultOpen)){retryPractice();return;}
  if(resultOpen)return;
  if(game.paused)return;
  const drift=game.state.drift;
  if(swapPressed&&drift.xLab){
    chooseRoadMode(drift.handling==='x'?'slide':'x');
    return;
  }
  if(nextPressed===previousPressed || (next&&previous))return;
  const available=drift.driftPractice?ROAD_SLOTS:ROAD_SLOTS.slice(0,3);
  const index=available.indexOf(drift.handling);
  const target=index<0 ? (nextPressed?0:available.length-1)
    : (index+(nextPressed?1:-1)+available.length)%available.length;
  chooseRoadMode(available[target]);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(250, now - game.last);
  game.last = now;
  pollPracticePad();

  let steps = 0;
  if (game.playing && !game.paused) {
    if(graphics)graphics.astraRace=true;
    game.acc += dt;
    while (game.acc >= TICK_MS) {
      game.acc -= TICK_MS;
      steps++;
      step(game.state, input.mask(0,game.state.drift?practiceShiftJet:undefined,game.state.drift?PRACTICE_PAD:null) | ((handKeys.size || touchHand.active) && game.state.drift ? DRIFT : 0) | ((jetKeys.active || touchJet.active) && game.state.drift ? NITRO : 0));
      if(game.state.linkedBanks)observeLinkedBanks(game.state.linkedBanks,game.state.tick,player(game.state),game.state.drift,game.state.events);
      const relay=game.state.basinRelay;
      if(relay&&relay.greenTick===null&&game.state.lights<=0)relay.greenTick=game.state.tick;
      if(relay&&stepBasinRelay(relay,game.state.tick,player(game.state),game.state.drift.banked,
        game.state.events.some(e=>e.mine&&e.t==='wall')))game.state.finished=true;
      const trial=game.state.sweeper;
      if(trial&&stepSweeper(trial,game.state.tick,player(game.state).s,game.state.drift.banked))game.state.finished=true;
      const jetExit=game.state.jetExit;
      if(jetExit&&stepJetExit(jetExit,game.state.tick,player(game.state),game.state.events.some(e=>e.mine&&e.t==='wall')))game.state.finished=true;
      const box=game.state.brakeBox;
      if(box&&stepBrakeBox(box,game.state.tick,game.state.route,player(game.state),game.state.events.some(e=>e.mine&&e.t==='wall')))game.state.finished=true;
      const slalom=game.state.slalom;
      if(slalom&&stepSlalom(slalom,game.state.tick,game.state.route,player(game.state),game.state.events.some(e=>e.mine&&e.t==='wall')))game.state.finished=true;
      const catchTrial=game.state.coastCatch;
      if(catchTrial&&stepCoastCatch(catchTrial,game.state.tick,game.state.route,player(game.state),game.state.drift.banked,
        game.state.events.some(e=>e.mine&&e.t==='wall')))game.state.finished=true;
      const lab=game.state.reversal;
      if(lab&&stepReversal(lab,game.state.tick,player(game.state).s,game.state.drift.banked,
        game.state.events.some(e=>e.mine&&e.t==='wall')))game.state.finished=true;
      drain(game.state);
      if (game.state.over || game.state.finished) {
        finish(game.state);
        break;
      }
    }
    sound.update(game.state);
    // How much of the next tick has already gone by. On a screen faster than
    // sixty the loop draws frames with no tick in them at all, and without this
    // the world stands still in every one of them.
    game.state.alpha = game.acc / TICK_MS;
    renderer.draw(game.state);
    renderDriftHUD(game.state);
    if (game.meter) meter(dt, steps);
    return;
  }

  // The menu is up, so the attract loop is riding.
  if (game.demo) {
    if(graphics)graphics.astraRace=false;
    game.acc += dt;
    let ticks = 0;
    while (game.acc >= TICK_MS && ticks < 4) {
      game.acc -= TICK_MS;
      ticks++;
      step(game.demo, autopilot(game.demo));
      game.demo.events.length = 0;
      if (game.demo.over || game.demo.finished) game.demo = attract();
    }
    game.demo.alpha = game.acc / TICK_MS;
    renderer.draw(game.demo, { chrome: false });
  }
}

/**
 * The frame meter, drawn straight onto the finished picture.
 *
 * Three numbers and one of them is the point. `ms` is how long the whole frame
 * took including everything the browser did with it; the `x` is how many
 * simulation steps went into it.
 *
 *   x1                  a game running at speed
 *   x2 and x1 by turns  a game that has run out of frame
 *   x0 and x1 by turns  a screen running faster than sixty
 *
 * The last of those is fine and used not to be: the world is drawn where it is
 * between ticks now rather than where the last tick left it, so a fast panel
 * gets smoother motion out of it rather than a stutter.
 *
 * All three look identical from the cockpit - the car appears to shiver - and
 * none of them has anything to do with the car, which is the whole reason this
 * is here. Both of the first two were found with it, in one screenshot each,
 * after a good deal of measuring the road.
 */
const meterTimes = [];
function meter(dt, steps) {
  meterTimes.push(dt);
  if (meterTimes.length > 30) meterTimes.shift();
  const worst = Math.max(...meterTimes);
  const rt = renderer.ui;
  const bad = worst > 18;
  rt.panel(4, 318, 116, 12, 0xff101018, bad ? 0xff4060ff : 0xff40a060);
  rt.text(`${dt.toFixed(1)}MS X${steps} ${renderer.rt.tris}T`, 8, 321,
    bad ? 0xff4060ff : 0xffd0d8e0);
}

/** Whatever the simulation said happened, said out loud. */
function drain(state) {
  for (const event of state.events) sound.play(event);
}

/**
 * The car on the menu screen.
 *
 * Not an opponent and not a replay: the game's own reference driver, which is
 * the same braking arithmetic the rivals use, given a little less grip than it
 * has. It is not quick and is not supposed to be - an attract screen wants to
 * look like somebody playing, and somebody playing is somebody you can beat.
 */
const autopilot = (state) => driveLine(state, 0.88);

function attract() {
  // Always a grand prix behind the menu, whatever is selected in front of it: an
  // empty circuit is the correct thing to qualify on and the wrong thing to
  // watch.
  const state = makeRace({ route, mode: 'gp', tier, dusk, wing, seed: (Math.random() * 1e9) | 0 });
  state.playerShell=garage.get();
  // Started a long way in, at speed, with the lights already out and the clock
  // wound up: the menu is never showing a standing start it will not finish, and
  // never the same forty metres of track twice.
  const at = Math.random() * state.route.metres + 200;
  for (const car of state.cars) {
    car.s += at;
    car.speed = 62;
    car.lap = Math.floor(car.s / state.route.metres);
  }
  state.lights = 0;
  state.clock = 9999;
  state.laps = 99;
  return state;
}

// --- Starting and stopping ----------------------------------------------------

function renderDriftHUD(state) {
  const d = state.drift;
  if (!d) return;
  for(const button of document.querySelectorAll('[data-road-mode]'))button.setAttribute('aria-pressed',String(button.dataset.roadMode===d.handling));
  const score = Math.floor(d.banked);
  const chain = Math.floor(d.chain);
  const text = chain > 0 ? 'CHAIN +' + chain.toLocaleString() + ' / ' + Math.round(d.angle) + '°' : driftHudCallout(d);
  const ice=player(state).ice;
  const fuel=Math.round((ice?.charge??1)*100)+'%';
  const jet=ice?.boost>0?'JET FIRING '+fuel:ice?.jetSpent?'RELEASE JET · '+fuel:'JET '+fuel;
  if(state.basinRelay){
    const car=player(state);
    driftHUD.textContent=relayHUD(state.basinRelay,car.s,car,state.tick)+' / '+jet;
    return;
  }
  if(state.slalom){
    driftHUD.textContent=slalomHUD(state.slalom,player(state).s);
    return;
  }
  if(state.freeBasin){
    driftHUD.textContent='FREE BASIN / '+d.handling.toUpperCase()+' / '+jet+
      ' / '+(chain>0?'CHAIN +'+chain.toLocaleString():score.toLocaleString()+' BANKED')+
      ' / '+Math.round(d.angle)+'° SLIP / '+(linkedBankCue(state.linkedBanks,state.tick)||basinDriftCue(d,player(state)));
    return;
  }
  if(state.brakeBox){
    driftHUD.textContent=brakeBoxHUD(state.brakeBox,player(state));
    return;
  }
  if(state.coastCatch){
    driftHUD.textContent=coastCatchHUD(state.coastCatch,player(state).s,d.banked);
    return;
  }
  if(state.jetExit){
    driftHUD.textContent=jetExitHUD(state.jetExit,state.tick,player(state).s,ice?.charge??1);
    return;
  }
  if(state.reversal){
    driftHUD.textContent = reversalHUD(state.reversal,state.tick,player(state).s)+ " / "+score.toLocaleString()+" pts";
    return;
  }
  if(state.sweeper){
    driftHUD.textContent = sweeperHUD(state.sweeper,state.tick,player(state).s)+' / '+score.toLocaleString()+' pts / '+jet;
    return;
  }
  driftHUD.textContent = (d.xLab?'BASIN X UNRANKED / ':state.rc?'RC UNRANKED · '+Math.round(player(state).speed*3.6)+' km/h · ':'DRIFT ')+score.toLocaleString()+'  •  '+jet+'  /  '+text;
}
const freeBasinRoute=document.getElementById("freeBasinRoute");
const basinRelayTerrain=document.getElementById("basinRelayTerrain");
const basinRelayCoach=document.getElementById("basinRelayCoach");
const basinRelayCleanReferences=new Map();
const basinRelayReferenceKey=(variant,coach)=>variant+":"+coach;
const relayTerrain={open:'open',rift:'rift-cut',tide:'tidal-reach','rift-tide':'rift-tide',foundry:'foundry',floodgate:'floodgate'};
function updateRelayBrief(){
  document.getElementById('basinRelayBrief').textContent=relayBrief(relayTerrain[basinRelayTerrain.value],basinRelayCoach.value);
}
for(const el of [basinRelayTerrain,basinRelayCoach])el.addEventListener('change',updateRelayBrief);
updateRelayBrief();
function startRun(drill=false, retryAt=null, basinMark=null, basinRoute=freeBasinRoute.value, basinHandling=null, coach='off') {
  const reversal=drill==="reversal";
  const sweeper=drill===true;
  const jetExit=drill==="jet-exit";
  const coastCatch=drill==='coast-catch';
  const brakeBox=drill==='brake-box'?BOX:drill==='jet-brake-box'?JET_BOX:null;
  const freeBasin=drill==='free-basin';
  const slalom=drill==='offset-slalom'||drill==='mirror-slalom'||drill==='crosscurrent-slalom';
  const relayVariant=({ 'basin-relay':'open','basin-rift':'rift-cut','basin-tide':'tidal-reach','basin-rift-tide':'rift-tide','basin-foundry':'foundry','basin-floodgate':'floodgate' })[drill];
  const relay=!!relayVariant;
  const rift=relayUsesRift(relayVariant);
  const trial=relay||sweeper||reversal||jetExit||coastCatch||brakeBox||slalom;
  const sessionMode=trial||freeBasin?'drift':mode;
  const sessionRoute=freeBasin?basinRoute:relay?RELAY.route:slalom?SLALOM.route:brakeBox?brakeBox.route:coastCatch?CATCH.route:jetExit?JET_EXIT.route:reversal?REVERSAL.route:sweeper?SWEEPER.route:route;
  lastPracticePad = null;
  sound.wake();
  game.state = makeRace({ route:sessionRoute, mode: sessionMode === 'drift' || sessionMode === 'rc' ? 'qual' : sessionMode, tier, dusk, wing, seed: trial?9:(Date.now() & 0x7fffffff) });
  game.state.playerShell=garage.get();
  if (sessionMode === 'drift' || sessionMode === 'rc') {
    game.state.drift = freshDrift();
    game.state.freeBasin=freeBasin;
    if(freeBasin){game.state.basinRoute=sessionRoute;game.state.linkedBanks=newLinkedBanks();}
    game.state.basinMark=freeBasin&&basinMark?.route===sessionRoute?basinMark:null;
    game.state.route = driftCourse(game.state.route,brakeBox?'classic':trial||freeBasin?'basin':sessionMode==='rc'?'classic':venue.value,ROUTES[sessionRoute].real);
    const xLab=coastCatch||(!trial&&sessionMode==='drift'&&!!game.state.route.basinScale&&document.getElementById('basinX').checked);
    game.state.drift.xLab=xLab;
    const start=brakeBox||slalom?'grip':coastCatch?'slide':xLab?'x':jetExit?"grip":relay||reversal?"ice":initialRoadHandling(roadStart.value);
    game.state.drift.holdHandbrake=!brakeBox&&holdHandbrakeByDefault(sessionMode,!game.state.route.basinScale);
    game.state.drift.driftPractice=!relay&&!slalom&&!brakeBox&&!coastCatch&&!jetExit&&!reversal&&(start==='drift'||document.getElementById('driftPractice').checked);
    game.state.drift.initialHandling=game.state.drift.handling=
      freeBasin&&roadModeAvailable(game.state,basinHandling)?basinHandling:start;
    if(sessionMode==='rc'){
      game.state.rc=rcTune.get();
      game.state.rcRetryAt=retryAt;
    }
    game.state.classicTune = fixedClassicTune(sessionMode, game.state.route);
    game.state.laps = 1;
    game.state.clock = 360;
    game.state.lights = freeBasin?0:60;
    const kart=player(game.state);
    kart.s=relay?RELAY.spawn:brakeBox?brakeBox.spawn:coastCatch?CATCH.spawn:jetExit?JET_EXIT.spawn:reversal?REVERSAL.spawn:sweeper?SWEEPER.spawn:sessionMode==='rc'?(retryAt??0):0;kart.lap=0;kart.x=0;
    if(game.state.basinMark){
      kart.s=game.state.basinMark.s;
      kart.x=game.state.basinMark.x;
      if(Number.isFinite(game.state.basinMark.heading))kart.ice=freshIceKart(game.state.basinMark.heading);
    }
    if(relay){
      if(rift)game.state.route=riftCutCourse(game.state.route);
      if(relayVariant==='rift-tide')game.state.route={...game.state.route,basinShelf:true};
      if(relayVariant==='foundry')game.state.route={...game.state.route,basinFoundryBank:true};
      game.state.basinRelay=startBasinRelay(relayVariant,coach,basinRelayCleanReferences.get(basinRelayReferenceKey(relayVariant,coach)),document.getElementById("basinRelayGhost").checked);
    }
    if(slalom)game.state.slalom=startSlalom(drill==='mirror-slalom',drill==='crosscurrent-slalom');
    if(sweeper)game.state.sweeper=startSweeper();
    if(reversal)game.state.reversal=startReversal(reversalReference);
    if(jetExit)game.state.jetExit=startJetExit();
    if(coastCatch)game.state.coastCatch=startCoastCatch();
    if(brakeBox)game.state.brakeBox=startBrakeBox(brakeBox);
    game.state.ghost = null;
  } else haunt(game.state);
  document.getElementById('rcPause').hidden=sessionMode!=='rc';
  document.getElementById('pausePadHint').hidden=!game.state.drift;
  document.getElementById('resultPadHint').hidden=!game.state.drift;
  for(const button of practiceRetryButtons)button.hidden=!game.state.drift;
  document.getElementById('driftPracticeLive').classList.toggle('hidden',!game.state.drift?.driftPractice);
  document.getElementById('basinXLive').classList.toggle('hidden',!game.state.drift?.xLab);
  roadHUD.hidden = driftHUD.hidden = !game.state.drift;
  driftHUD.classList.toggle('sweeper-trial',trial);
  driftHUD.classList.toggle('basin-relay',relay);
  roadHUD.classList.toggle('basin-relay',relay);
  driftHUD.classList.toggle('free-basin',freeBasin);
  roadHUD.classList.toggle('free-basin',freeBasin);
  driftPad.hidden = jetPad.hidden = !game.state.drift;
  handKeys.clear(); jetKeys.clear(); clearTouchActions();
  game.playing = true;
  game.paused = false;
  game.acc = 0;
  game.demo = null;
  renderer.reset();
  if(graphics)graphics.skyAxis=null;
  menu.classList.add('hidden');
  overBox.classList.add('hidden');
  hiscoreBox.classList.add('hidden');
  touch.show(isTouchDevice());
  sound.start();
  canvas.focus();
}

/**
 * Give the run a lap to race against, if there is one to be had.
 *
 * Qualifying only. A grand prix already has seven cars to worry about and an
 * eighth that cannot be hit would be a distraction rather than a rival.
 *
 * Your own best goes on first because it is already in hand and the run starts
 * now; the board's is fetched alongside and takes over when it arrives, which is
 * within a second and always before the lights go out. If there is no board, or
 * nobody has posted a lap here, your own is what you race and that is the common
 * case for the first hour with a new circuit.
 */
function haunt(state) {
  if (state.mode !== 'qual') return;
  const nodes = state.route.length;
  state.ghost = ownBest(route, tier, nodes);
  bestPosted(levelOf(mode, route, tier), nodes).then((posted) => {
    // Only if the run is still the one that asked for it.
    if (!posted || game.state !== state) return;
    if (!state.ghost || posted.lap < state.ghost.lap) {
      state.ghost = posted;
      state.ghostAt = null;
    }
  });
}

function toMenu(page = 'drive') {
  clearTouchActions();
  roadHUD.hidden=driftHUD.hidden=true;
  game.playing = false;
  game.paused = false;
  sound.stop();
  touch.show(false);
  menu.classList.remove('hidden');
  showMenuPage(page, true);
  pauseBox.classList.add('hidden');
  renderer.reset();
  if(graphics)graphics.skyAxis=null;
  game.demo = attract();
}

/** The end of a run: the board first, and the result card if it declines. */
function finish(state) {
  clearTouchActions();
  roadHUD.hidden=driftHUD.hidden=true;
  game.playing = false;
  sound.stop();
  touch.show(false);
  if (!state.drift && offerRecord(state)) return;
  showResult(state);
}

function renderHandlingReview(d) {
  const details=document.getElementById('handlingReview');
  details.hidden=!d;details.open=false;
  const list=document.getElementById('handlingReviewList');
  list.textContent='';
  if(!d)return;
  const changes=d.modeChanges??[], n=changes.length;
  document.getElementById('handlingReviewLabel').textContent=
    'Handling: '+(!n?'No switches':n===1?'1 switch':n+' switches');
  document.getElementById('handlingReviewStart').textContent=
    'Started in '+(ROAD_MODES[d.initialHandling]?.label??'Ice')+(n>4?' / Last 4 switches':'');
  for(const {from,to,atGrid,distance} of changes.slice(-4)){
    const item=document.createElement('li');
    const where=atGrid?'Grid: ':Number.isFinite(distance)?distance+' m: ':'';
    item.textContent=where+ROAD_MODES[from].label+' to '+ROAD_MODES[to].label;
    list.appendChild(item);
  }
}

// Page-session targets are independent: the mirrored gates are a different route through the course.
const slalomCleanTargets=new Map();
function showResult(state) {
  renderHandlingReview(state.drift);
  const p = player(state);
  const done = state.finished;
  const title = document.getElementById('overTitle');
  const text = document.getElementById('overText');

  if(state.basinRelay){
    const run=state.basinRelay;
    const result=relayResult(run);title.textContent=result.title;text.textContent=result.text;
    const clean=cleanRelayReference(run);
    const key=basinRelayReferenceKey(run.variant,run.coach);
    if(clean&&!basinRelayCleanReferences.has(key))basinRelayCleanReferences.set(key,clean);
  }else if(state.slalom){
    const run=state.slalom, key=run.crosscurrent?'current':run.mirrored, best=slalomCleanTargets.get(key)??null;
    const result=slalomResult(run,best);title.textContent=result.title;text.textContent=result.text;
    if(run.result?.passed&&(best===null||run.result.ticks<best))slalomCleanTargets.set(key,run.result.ticks);
  }else if(state.brakeBox){
    const result=brakeBoxResult(state.brakeBox);title.textContent=result.title;text.textContent=result.text;
  }else if(state.coastCatch){
    const result=coastCatchResult(state.coastCatch);title.textContent=result.title;text.textContent=result.text;
  }else if(state.jetExit){
    const result=jetExitResult(state.jetExit);title.textContent=result.title;text.textContent=result.text;
  }else if(state.reversal){
    const lab=state.reversal;
    const result=reversalResult(lab);
    title.textContent=result.title;text.textContent=result.text;
    if(lab.result&&!reversalReference)reversalReference=Object.freeze({...lab.result});
  } else if(state.sweeper){
    const result=sweeperResult(state.sweeper);
    title.textContent=result.title;text.textContent=result.text;
  } else if (state.rc) {
    const result=rcResult(state);
    title.textContent=result.title;
    text.textContent=result.text;
  } else if (state.drift) {
    const result = driftResult(route, state);
    title.textContent = result.title;
    text.textContent = result.text;
  } else if (state.mode === 'qual') {
    title.textContent = p.best ? 'LAP SET' : 'NO TIME';
    text.textContent = p.best
      ? `${formatTime(p.best)}, best of ${lapOf(p)} laps.`
      : 'The clock went before a lap was finished. There is no time to show and '
        + 'nothing to beat.';
  } else {
    title.textContent = done
      ? (state.place === 1 ? 'WINNER' : `FINISHED ${ordinal(state.place)}`)
      : 'OUT OF TIME';
    text.textContent = done
      ? `${formatTime(finalTicks(state))} for ${state.laps} laps, ${ordinal(state.place)} `
        + `of ${state.field}, from ${ordinal(p.slot + 1)} on the grid. `
        + `Best lap ${formatTime(p.best)}.`
      : `The clock went on lap ${lapOf(p) + 1}, ${ordinal(state.place)} of `
        + `${state.field}. Checkpoints are the only thing that puts seconds back.`;
  }
  overBox.classList.remove('hidden');
  document.getElementById(state.drift ? 'retryResult' : 'overBack').focus({preventScroll:true});
}

function retryPractice() {
  if(!game.state?.drift||(!game.playing&&overBox.classList.contains('hidden')))return false;
  pauseBox.classList.add('hidden');
  touch.reset();
  const next=game.state.basinRelay?(({'rift-cut':'basin-rift','tidal-reach':'basin-tide','rift-tide':'basin-rift-tide',foundry:'basin-foundry',floodgate:'basin-floodgate'})[game.state.basinRelay.variant]??'basin-relay'):game.state.freeBasin?'free-basin':game.state.slalom?(game.state.slalom.crosscurrent?'crosscurrent-slalom':game.state.slalom.mirrored?'mirror-slalom':'offset-slalom'):game.state.brakeBox?(game.state.brakeBox.box.jet?'jet-brake-box':'brake-box'):game.state.coastCatch?'coast-catch':game.state.jetExit?"jet-exit":game.state.reversal?"reversal":!!game.state.sweeper;
  startRun(next,game.state.rcRetryAt??null,game.state.basinMark??null,game.state.basinRoute,
    game.state.freeBasin?game.state.drift.handling:null,game.state.basinRelay?.coach);
  return true;
}
const rcRetryButton=document.getElementById('rcRetryPoint');
const rcRetryHint=document.getElementById('rcRetryHint');
function syncRCRetryPoint(){
  const state=game.state;
  const active=game.playing&&game.paused&&!!(state?.rc||state?.freeBasin);
  rcRetryButton.hidden=rcRetryHint.hidden=!active;
  if(!active)return;
  if(state.freeBasin){
    const mark=state.basinMark;
    rcRetryButton.disabled=false;
    rcRetryButton.textContent=mark?'Clear basin mark':'Mark this spot';
    rcRetryHint.textContent=mark?'Green diamond on the map. Restart returns here stopped, facing the saved direction, with the current handling mode.':
      'Save this spot and facing direction to repeat the approach. Restart keeps the current handling mode.';
    return;
  }
  const at=state.rcRetryAt;
  rcRetryButton.disabled=at===null&&Math.round(player(state).s)<=0;
  rcRetryButton.textContent=at===null?'Mark retry here':'Clear retry point';
  rcRetryHint.textContent=at===null?'Restart from this distance, stopped at the centre of the road.':
    'Restart point: '+at.toLocaleString()+' m. This session only.';
}
rcRetryButton.addEventListener('click',()=>{
  const state=game.state;
  if(!game.playing||!game.paused||!(state?.rc||state?.freeBasin)||rcRetryButton.disabled)return;
  if(state.freeBasin){
    const {s,x,ice}=player(state);
    state.basinMark=state.basinMark?null:{s,x,heading:ice?.heading,route:state.basinRoute};
  }else state.rcRetryAt=state.rcRetryAt===null?Math.round(player(state).s):null;
  syncRCRetryPoint();
});
const practiceRetryButtons=document.querySelectorAll('[data-retry-practice]');
for(const button of practiceRetryButtons)button.addEventListener('click',retryPractice);
document.getElementById('start').addEventListener('click', startRun);
document.getElementById('offsetSlalom').addEventListener('click',()=>startRun(document.getElementById('offsetSlalomLayout').value));
document.getElementById('freeBasin').addEventListener('click',()=>startRun('free-basin'));
document.getElementById('brakeBox').addEventListener('click',()=>startRun(document.getElementById('brakeBoxVariant').value));
document.getElementById('jetExit').addEventListener('click',()=>startRun('jet-exit'));
document.getElementById('coastCatch').addEventListener('click',()=>startRun('coast-catch'));
document.getElementById('basinRelay').addEventListener('click',()=>startRun(
  ({rift:'basin-rift',tide:'basin-tide','rift-tide':'basin-rift-tide',foundry:'basin-foundry',floodgate:'basin-floodgate'})[basinRelayTerrain.value]??'basin-relay',null,null,undefined,null,basinRelayCoach.value));
document.getElementById('sweeperTrial').addEventListener('click',()=>startRun(true));
document.getElementById('reversalLab').addEventListener('click',()=>{
  reversalReference=null;
  startRun("reversal");
});
document.getElementById('overBack').addEventListener('click', () => {
  overBox.classList.add('hidden');
  toMenu();
});
document.getElementById('resume').addEventListener('click', () => setPaused(false));
document.getElementById('quit').addEventListener('click', () => {
  overBox.classList.add('hidden');
  toMenu();
});
document.getElementById('btnPause').addEventListener('click', togglePause);

function togglePause() { setPaused(!game.paused); }

document.addEventListener('visibilitychange', () => {
  // Backgrounding solo practice must not cost a run. Never resume automatically.
  if (!document.hidden || !game.playing || !game.state?.drift) return;
  lastPracticePad = null;
  input.down.clear();
  handKeys.clear();
  setPaused(true);
});

function setPaused(paused) {
  if (!game.playing || game.paused === paused) return;
  game.paused = paused;
  pauseBox.classList.toggle('hidden', !game.paused);
  syncRCRetryPoint();
  if (game.paused) {
    jetKeys.clear(); clearTouchActions(); touch.reset(); sound.stop();
    document.getElementById('resume').focus({preventScroll:true});
  }
  else { sound.start(); canvas.focus(); }
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && game.playing && !visuals.modal.open && !rcTune.panel.open) {
    e.preventDefault();
    if (!e.repeat) togglePause();
  }
});

// --- The menu -----------------------------------------------------------------

// Let focused menu controls handle native activation before the keyboard
// event reaches the driving handler on window. Do not suppress the default.
for (const overlay of [menu, pauseBox, overBox]) {
  overlay.addEventListener('keydown', (event) => {
    if (['Enter', 'NumpadEnter', 'Space'].includes(event.code) &&
      event.target?.closest?.('button, summary')) event.stopPropagation();
  });
}

const menuPanel = menu.querySelector('.panel');
const menuPages = [...menu.querySelectorAll('[data-menu-page]')];
function showMenuPage(page, focus = false) {
  if (page !== 'settings') cancelKeyRebind();
  for (const button of menuPages) {
    const active = button.dataset.menuPage === page;
    button.setAttribute('aria-pressed', String(active));
    document.getElementById(button.getAttribute('aria-controls')).hidden = !active;
    if (active && focus) button.focus();
  }
  menu.querySelector('.panelFooter').hidden = page !== 'drive';
  menuPanel.scrollTop = 0;
}
for (const button of menuPages) {
  button.addEventListener('click', () => showMenuPage(button.dataset.menuPage));
}

function pick(attr, onPick) {
  for (const button of document.querySelectorAll(`[data-${attr}]`)) {
    button.addEventListener('click', () => {
      for (const other of document.querySelectorAll(`[data-${attr}]`)) {
        other.classList.toggle('active', other === button);
      }
      onPick(button.dataset[attr]);
    });
  }
}

pick('mode', (value) => {
  mode = value;
  renderMode();
  renderScores(mode, route, tier);
});
const circuitSearch=document.getElementById('circuitSearch');
circuitSearch.addEventListener('input',()=>{
  const needle=circuitSearch.value.trim().toLowerCase();let hits=0;
  for(const b of document.querySelectorAll('[data-route]')){
    b.hidden=!b.textContent.toLowerCase().includes(needle);
    if(!b.hidden)hits++;
  }
  document.getElementById('circuitCount').textContent=hits+(hits===1?' circuit':' circuits');
});
pick('route', (value) => {
  route = value;
  document.getElementById('currentCircuit').textContent=document.querySelector('[data-route="'+route+'"]').textContent;
  const picker = circuitSearch.closest('details');
  picker.open = false;
  circuitSearch.value = '';
  circuitSearch.dispatchEvent(new Event('input'));
  picker.querySelector('summary').focus();
  renderMode();
  document.getElementById('routeBlurb').textContent = ROUTES[route].blurb;
  renderScores(mode, route, tier);
  game.demo = attract();
});
pick('skill', (value) => {
  tier = value;
  renderSkill();
  renderScores(mode, route, tier);
});

venue.addEventListener('change',renderMode);
function renderMode() {
  for (const button of document.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  document.getElementById('start').textContent=({drift:'Start Drift Attack',rc:'Start RC Mode',gp:'Start Grand Prix',qual:'Start Qualifying'})[mode];
  document.getElementById('driveSelection').textContent = document.getElementById('currentCircuit').textContent;
  document.getElementById('rcSetup').hidden = mode !== 'rc';
  document.getElementById('skillRow').classList.toggle('hidden',mode !== 'gp');
  document.getElementById('skillBlurb').hidden=mode !== 'gp';
  document.getElementById('wingRow').classList.toggle('hidden',mode === 'drift'||mode==='rc');
  document.getElementById('wingBlurb').hidden=mode === 'drift'||mode==='rc';
  document.getElementById('driftVenueRow').classList.toggle('hidden',mode !== 'drift');
  document.getElementById('roadModeRow').classList.toggle('hidden',mode !== 'drift'&&mode!=='rc');
  const classic=mode==='rc'||venue.value==='classic'||(venue.value==='auto'&&ROUTES[route].real);
  document.getElementById('basinXRow').hidden=mode!=='drift'||classic;
  const held=holdHandbrakeByDefault(mode,classic);
  roadStart.options[0].textContent=held?'Auto / Ice + held handbrake':'Auto / Ice (momentum)';
  document.getElementById('handbrakeDefault').hidden=!held;
  document.getElementById('modeBlurb').textContent = mode === 'rc'
    ? 'Unranked scale laboratory on the original circuit. Open RC tuning to adjust the car, chase camera and motor separately.'
    : mode === 'drift'
    ? (classic?'Original circuit with the Classic scale tune. Brake for real kerbs and hairpins; the original barriers end a drift chain.':'Open plasma basin. Use the whole floor, countersteer to catch the slide, and fire the jet along the nose.')
    : mode === 'qual'
    ? 'An empty circuit and a long clock. Three laps, and the quickest single one '
      + 'is what the board keeps. Nobody in the way and nobody to blame.'
    : 'Seven other cars and a standing start from the back row. They are within a '
      + 'per cent of each other and of you, they will shut the door, and the board '
      + 'keeps the whole race rather than your best lap.';
}
pick('wing', (value) => {
  wing = value;
  renderWing();
  game.demo = attract();
});
pick('dusk', (value) => {
  dusk = value === 'on';
  renderDusk();
  game.demo = attract();
});
pick('sound', (value) => sound.enable(value === 'on'));

function renderDusk() {
  document.getElementById('duskBlurb').textContent = dusk
    ? 'The race starts in the afternoon, has the sun on the horizon by the second '
      + 'lap and finishes in the dark. The floodlights come on at dusk.'
    : 'Daylight the whole way. A circuit you are learning is easier to learn in '
      + 'the light, and the board does not care either way.';
}
pick('talk', (value) => sound.voice(value === 'on'));

/**
 * What the wing costs and what it buys, in the two numbers you can feel.
 *
 * The top speed is worked out from the drag the car is carrying rather than
 * written down here, because a number typed into a blurb is a number that goes
 * quietly wrong the first time anybody touches ACCEL. The corner speed is quoted
 * for a sixty metre radius, which is a third gear corner, because a percentage
 * of grip means nothing and a speed through a corner means something.
 */
function renderWing() {
  const cfg = WINGS[wing] || WINGS.mid;
  const top = Math.round(topSpeedWith(cfg.drag) * 3.6);
  const corner = Math.round(Math.sqrt(GRIP * cfg.grip * 60) * 3.6);
  document.getElementById('wingBlurb').textContent
    = `About ${top} km/h flat out and ${corner} through a third gear corner. `
    + 'A few km/h in every corner against a great many at the end of the '
    + 'straight, so the circuit chooses this rather than you. It is on your car '
    + 'alone - the others run the medium wing whatever you pick - and the board '
    + 'does not ask which you had, because none of the three is quicker '
    + 'everywhere.';
}

function renderSkill() {
  const cfg = TIERS[tier];
  document.getElementById('skillBlurb').textContent
    = `Clock ${Math.round(cfg.clock * 100)}%, your grip ${Math.round(cfg.grip * 100)}%, `
    + `and the others driving at ${Math.round(cfg.ai * 100)}% of what they can do. `
    + 'Each setting keeps its own list.';
}

// --- The score board ----------------------------------------------------------

const pending = { open: false, entry: null, mode: 'gp', route: 'pass', tier: 'normal' };

const nameEntry = new NameEntry(document.getElementById('hiscoreLetters'), (name) => {
  try {
    globalThis.localStorage?.setItem('webtrack.name', name);
  } catch { /* private mode */ }
  const place = highscores.add(pending.mode, pending.route, pending.tier,
    { ...pending.entry, name });
  pending.open = false;
  hiscoreBox.classList.add('hidden');
  renderScores(pending.mode, pending.route, pending.tier, place);
  toMenu('records');
  syncScores();
});

window.addEventListener('keydown', (e) => {
  if (!pending.open) return;
  if (nameEntry.type(e.key)) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);

/**
 * The same picker, with something to press.
 *
 * The three letters are driven by the game's own stick and buttons, which is
 * right on a cabinet and on a keyboard and is nothing at all on a phone: those
 * controls live at the bottom of the screen, this panel is laid over the top of
 * them, and a tap lands on the panel. A run that had earned a time arrived at a
 * screen with no way off it.
 */
for (let slot = 0; slot < NAME_LENGTH; slot++) {
  for (const [row, by, label] of [
    ['hiscoreUp', -1, '▲'],
    ['hiscoreDown', 1, '▼'],
  ]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', () => {
      nameEntry.slot = slot;
      nameEntry.cycle(by);
      nameEntry.render();
      // Otherwise the button keeps focus and the next Space - which is the fist
      // on the default bindings - presses it again instead of confirming.
      button.blur();
    });
    document.getElementById(row).appendChild(button);
  }
}

document.getElementById('hiscoreLetters').addEventListener('click', (e) => {
  const at = [...e.currentTarget.children].indexOf(e.target);
  if (at < 0) return;
  nameEntry.slot = at;
  nameEntry.render();
});

document.getElementById('hiscoreOk').addEventListener('click', () => nameEntry.confirm());

/**
 * What counts, which is not the same thing in the two modes.
 *
 * A race has to have been finished: a board of race times cannot hold one that
 * stopped halfway, because somebody who gave up on lap one has a shorter elapsed
 * time than anybody who got to the flag. A qualifying lap only has to exist -
 * the session running out of time with two good laps behind you is a normal way
 * for qualifying to end, and the lap still counts.
 */
function offerRecord(state) {
  if (pending.open) return true;
  const p = player(state);
  const qual = state.mode === 'qual';
  if (qual ? !p.best : !state.finished) return false;
  keepLap(state);

  const entry = {
    id: makeId(),
    name: lastName(),
    time: finalTicks(state),
    place: qual ? 1 : state.place,
    metres: Math.round(state.route.metres),
    at: Date.now(),
  };
  if (!highscores.qualifies(mode, route, tier, entry)) return false;

  pending.entry = entry;
  pending.mode = mode;
  pending.route = route;
  pending.tier = tier;
  pending.open = true;
  document.getElementById('hiscoreLine').textContent
    = `${formatTime(entry.time)}: number `
    + `${placeOf(highscores.table(mode, route, tier), entry)} `
    + `of the ${boardName(mode, route, tier)} board`;
  hiscoreBox.classList.remove('hidden');
  // Out of the way while the picker is up. They sit under this panel and cannot
  // be reached anyway, and a control showing through an overlay that swallows
  // every tap is worse than no control at all.
  touch.show(false);
  nameEntry.start(lastName());
  return true;
}

/**
 * The recording of the best lap of this run, kept if it beats what is on file.
 *
 * Done whether or not the lap gets on the board, because the board is ten rows
 * shared with everybody and your own best is yours: a driver who is nowhere near
 * the top ten still wants something to chase, and the lap they did yesterday is
 * exactly the right thing.
 *
 * It is posted as well, but only when it would be the quickest lap anybody has
 * put up here - one recording per list is all the board keeps, and a lap that
 * cannot be the fastest is two kilobytes nobody will ever fetch.
 */
function keepLap(state) {
  if (state.mode !== 'qual' || !state.best) return;
  const nodes = state.route.length;
  const ticks = Math.round(state.best.time);
  const packed = pack(state.best, ticks);
  keepOwn(route, tier, nodes, packed, ticks, lastName());
  const top = highscores.table(mode, route, tier)[0];
  if (!top || ticks < top.time) {
    postGhost(levelOf(mode, route, tier), nodes, packed, ticks, lastName());
  }
}

function lastName() {
  try {
    return globalThis.localStorage?.getItem('webtrack.name') || 'AAA';
  } catch {
    return 'AAA';
  }
}

async function syncScores() {
  const url = boardFor(location);
  if (!url) return false;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ board: highscores.all() }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (!data?.board) return false;
    highscores.absorb(data.board);
    renderScores(mode, route, tier);
    return true;
  } catch {
    return false;
  }
}

function boardName(m, r, t) {
  return `${MODES[m].label.toUpperCase()} ${ROUTES[r].label} ${t.toUpperCase()}`;
}

function renderScores(m, r, t, freshPlace = 0) {
  const hasBoard = m === 'gp' || m === 'qual';
  document.getElementById('scoresBox').hidden = !hasBoard;
  document.getElementById('recordsUnavailable').hidden = hasBoard;
  if (!hasBoard) return;
  const body = document.getElementById('scoresBody');
  document.getElementById('scoresLevel').textContent = boardName(m, r, t);
  body.innerHTML = '';
  const rows = highscores.table(m, r, t);
  for (let i = 0; i < rows.length; i++) {
    const tr = document.createElement('tr');
    if (i + 1 === freshPlace) tr.className = 'fresh';
    for (const [cls, text] of [
      ['place', `${i + 1}`],
      ['name', rows[i].name],
      ['result', formatTime(rows[i].time)],
      // Labelled rather than bare. A column of "4"s next to a column of times is
      // a column nobody can read without being told what it is.
      // Where they finished, which qualifying does not have an answer to.
      ['stage', m === 'qual' || rows[i].place > 90 ? '\u2014' : ordinal(rows[i].place)],
      ['when', new Date(rows[i].at).toLocaleDateString()],
    ]) {
      const td = document.createElement('td');
      td.className = cls;
      td.textContent = text;
      tr.appendChild(td);
    }
    body.appendChild(tr);
  }
  document.getElementById('scoresNote').textContent = rows.length
    ? (m === 'qual'
      ? 'The quickest single lap of the session. Each circuit and setting keeps its '
        + 'own list, and qualifying and the race keep separate ones.'
      : 'The whole race, from the lights to the flag, with where you finished beside '
        + 'it. Only a race you got to the end of goes on the board.')
    : 'Nothing here yet. Set a time on this circuit on this setting and the list is '
      + 'yours.';
}

// --- Changing the keys ---------------------------------------------------------
//
// The same arrangement as the other four games, on the same shared input module.
// The labels are this game's own, because "kick or slide" means something else
// here and "pod" means nothing at all.

const KEY_LABELS = {
  up: 'Accelerate',
  down: 'Brake',
  left: 'Steer left',
  right: 'Steer right',
  fire: 'Accelerate (2)',
  switch: 'Brake (2)',
};

let binding = null;
const controlsBox = document.getElementById('controlsBox');
const bindHint = document.getElementById('bindHint');
function cancelKeyRebind() {
  if (!binding) return;
  binding = null;
  bindHint.textContent = 'Key change cancelled.';
  renderKeys();
}
controlsBox.addEventListener('toggle', () => {
  if (!controlsBox.open) cancelKeyRebind();
});
const roadKeyTable=document.getElementById('roadKeysBody');
const roadKeyNote=document.getElementById('roadKeyNote');
function renderRoadKeys(){
  roadKeyTable.replaceChildren();
  const usedDriving=driveCodes();
  for(let i=0;i<ROAD_SLOTS.length;i++){
    const mode=ROAD_SLOTS[i],label=ROAD_MODES[mode].label;
    const row=document.createElement('tr'),title=document.createElement('td'),cell=document.createElement('td');
    const select=document.createElement('select');
    title.textContent=label;
    select.dataset.roadKeySlot=String(i);
    select.setAttribute('aria-label',label+' shortcut');
    for(const key of ROAD_KEY_OPTIONS){
      const option=document.createElement('option');
      option.value=key;option.textContent=roadKeyLabel(key);
      option.disabled=usedDriving.includes(key);
      select.append(option);
    }
    select.value=roadKeys[i];
    select.addEventListener('change',()=>{
      const prior=roadKeys.indexOf(select.value),next=assignRoadKey(roadKeys,i,select.value,driveCodes());
      if(!next){select.value=roadKeys[i];return;}
      roadKeys=next;saveRoadKeys(roadStorage(),roadKeys);
      roadKeyNote.textContent=prior>=0&&prior!==i?'Swapped '+label+' and '+ROAD_MODES[ROAD_SLOTS[prior]].label+' shortcuts.':label+' shortcut saved.';
      renderRoadKeys();roadKeyTable.querySelector('[data-road-key-slot="'+i+'"]').focus();
    });
    cell.append(select);row.append(title,cell);roadKeyTable.append(row);
    const button=roadHUD.querySelector('[data-road-mode="'+mode+'"]');
    button.textContent=roadKeyLabel(roadKeys[i])+' '+label;
    button.title=label+' handling / '+roadKeyLabel(roadKeys[i]);
  }
  const key=basinXKey(roadKeys,usedDriving),xButton=document.getElementById('basinXLive');
  xButton.textContent=key?roadKeyLabel(key)+' X':'X mode';
  xButton.title='Basin X'+(key?' / '+roadKeyLabel(key):'')+' / Pad Y swaps Slide and X';
  const xHint=document.getElementById('basinXHint');
  xHint.textContent='Launch in X. '+(key?roadKeyLabel(key)+' selects X; ':'')+'pad Y swaps Slide and X.';
  document.getElementById('roadQuickHint').textContent=ROAD_SLOTS.map((mode,i)=>roadKeyLabel(roadKeys[i])+' '+ROAD_MODES[mode].label+(mode==='drift'?' (practice only)':'')).join(' / ');
}
document.getElementById('roadKeyReset').addEventListener('click',()=>{
  roadKeys=resolveRoadKeys(DEFAULT_ROAD_KEYS,driveCodes());saveRoadKeys(roadStorage(),roadKeys);
  roadKeyNote.textContent='Reset to available default keys.';
  renderRoadKeys();
});

function renderKeys() {
  const body = document.getElementById('keysBody');
  body.innerHTML = '';
  for (const action of ACTIONS) {
    const tr = document.createElement('tr');
    const label = document.createElement('td');
    label.textContent = KEY_LABELS[action];
    tr.appendChild(label);
    const td = document.createElement('td');
    const button = document.createElement('button');
    button.className = 'keyBtn';
    button.dataset.bindAction = action;
    button.textContent = keyLabel(bindings[0][action]);
    button.addEventListener('click', () => {
      if (binding && binding !== action) {
        const previous = body.querySelector('[data-bind-action="' + binding + '"]');
        previous.textContent = keyLabel(bindings[0][binding]);
      }
      binding = action;
      button.textContent = '...';
      document.getElementById('bindHint').textContent = `Press a key for ${KEY_LABELS[action]}.`;
    });
    td.appendChild(button);
    tr.appendChild(td);
    body.appendChild(tr);
  }

  roadKeys=resolveRoadKeys(roadKeys,driveCodes());
  renderRoadKeys();
  const select = document.querySelector('[data-preset="0"]');
  select.innerHTML = '';
  const currentPreset=PRESETS.find(p=>ACTIONS.every(action=>p.bindings[action]===bindings[0][action]));
  if(!currentPreset){
    const custom=document.createElement('option');
    custom.value='custom';custom.textContent='Custom keys';custom.disabled=true;
    select.append(custom);
  }
  for (const preset of PRESETS) {
    const option = document.createElement('option');
    option.value = preset.key;
    option.textContent = preset.label;
    select.appendChild(option);
  }
  select.value=currentPreset?.key??'custom';
  select.onchange = () => {
    const preset = PRESETS.find((x) => x.key === select.value);
    if (!preset) return;
    bindings[0] = { ...preset.bindings };
    input.setBindings(bindings);
    saveBindings(bindings, BINDINGS_KEY);
    renderKeys();
  };
}

window.addEventListener('keydown', (e) => {
  if (binding && (!controlsBox.open || menu.classList.contains('hidden') ||
    document.getElementById('menu-settings').hidden || visuals.modal.open ||
    rcTune.panel.open)) cancelKeyRebind();
  if (!binding) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.code !== 'Escape') {
    bindings[0] = rebindAction(bindings[0],binding,e.code);
    input.setBindings(bindings);
    saveBindings(bindings, BINDINGS_KEY);
    const adjusted=resolveRoadKeys(roadKeys,driveCodes());
    if(adjusted.some((key,i)=>key!==roadKeys[i])){
      roadKeys=adjusted;saveRoadKeys(roadStorage(),roadKeys);
      roadKeyNote.textContent='A handling shortcut moved to avoid a driving-key conflict.';
    }
  }
  const action = binding;
  binding = null;
  bindHint.textContent = e.code==='Escape'?'Key change cancelled.':'Key applied and saved. Click another key to change it.';
  renderKeys();
  document.querySelector('[data-bind-action="' + action + '"]').focus();
}, true);

// --- The picker's own input -----------------------------------------------------
//
// The three letters read the stick directly rather than through the loop,
// because the loop is not running: the run that earned them is over.

function pickerFrame() {
  requestAnimationFrame(pickerFrame);
  if (!pending.open) return;
  if (!nameEntry.step(input.mask(0))) pending.open = false;
}

// --- Fitting the window ---------------------------------------------------------

function fit() {
  renderer.size(window.innerWidth, window.innerHeight);
}

window.addEventListener('resize', fit);
window.addEventListener('orientationchange', fit);
fit();

document.getElementById('routeBlurb').textContent = ROUTES[route].blurb;
for(const button of document.querySelectorAll('[data-mode]'))button.classList.toggle('active',button.dataset.mode===mode);
renderMode();
renderDusk();
renderSkill();
renderWing();
renderKeys();
renderScores(mode, route, tier);
garage.onChange(id=>{if(game.demo)game.demo.playerShell=id;});
game.demo = attract();
game.last = performance.now();
requestAnimationFrame(frame);
requestAnimationFrame(pickerFrame);

/**
 * Photograph mode: a race set up from the address bar, for the tools.
 *
 * `?play=monza&ticks=900` opens the page straight into a race at Monza with
 * fifteen seconds of it already driven by the game's own reference driver, and
 * then sets `window.__ready`. That is what tools/screenshot.js waits for.
 *
 * It exists because the renderer needs a graphics card now and therefore a real
 * browser, and a real browser has to be told what to show. The work is split
 * where the two halves are good at it: the tool runs the simulation in Node to
 * find the tick a picture should be taken at - which is a search, and a search
 * over three thousand ticks is a second of arithmetic - and then asks the page
 * for exactly that tick. The same seed and the same hands give the same race in
 * both places, which is the property simtest checks anyway.
 *
 * Everything it can set is something the menu can also set. Without `play=`
 * none of it runs.
 */
{
  const q = new URLSearchParams(location.search);
  const want = q.get('play');
  if (want && ROUTES[want]) {
    route = want;
    mode = MODES[q.get('mode')] ? q.get('mode') : 'gp';
    tier = TIERS[q.get('tier')] ? q.get('tier') : 'normal';
    wing = WINGS[q.get('wing')] ? q.get('wing') : 'mid';
    dusk = q.get('dusk') === '1';
    const seed = Number(q.get('seed')) || 20260903;
    sound.enable(false);
    game.state = makeRace({ route, mode, tier, dusk, wing, seed });
    /**
     * A lap to race against, for the one picture that is about racing one.
     *
     * Driven here and now rather than loaded from the board: a photograph of the
     * ghost should be a photograph of the thing, and the board on the machine
     * taking the picture is empty.
     */
    if (q.get('ghost') === '1') {
      const warm = makeRace({ route, mode: 'qual', tier, seed });
      for (let t = 0; t < 40000 && !warm.over; t++) {
        step(warm, driveLine(warm, 0.97));
        warm.clock = 999;
      }
      if (warm.best) {
        const length = game.state.route.length;
        game.state.ghost = {
          ...unpack(pack(warm.best, Math.round(warm.best.time)), length), name: 'REC',
        };
      }
    }
    game.playing = true;
    game.paused = false;
    game.acc = 0;
    game.demo = null;
    renderer.reset();
  if(graphics)graphics.skyAxis=null;
    menu.classList.add('hidden');

    const ticks = Math.min(60 * 60 * 10, Number(q.get('ticks')) || 0);
    const push = Number(q.get('push')) || 0.95;
    for (let t = 0; t < ticks; t++) {
      step(game.state, driveLine(game.state, push));
      // Neither the clock nor the flag is what a photograph is about, and
      // running out of either halfway through a set of pictures would leave the
      // rest of them of the same frame.
      game.state.clock = Math.max(game.state.clock, 40);
      game.state.over = false;
      game.state.finished = false;
      // The camera is eased towards where it should be a little each tick, so it
      // has to be stepped every tick rather than only on the frame that is kept.
      // Eased only on the kept frame it ends up four hundred metres behind the
      // car, which produces a picture of a road disappearing sideways and half
      // an hour of looking for a bug in the projection.
      renderer.follow(game.state, player(game.state));
    }
    // Held still while the picture is taken. A frame is still drawn every time
    // round the loop, so the page is live rather than frozen.
    game.paused = true;
    renderer.draw(game.state);
    /**
     * A way in for the measuring tools.
     *
     * Only in photograph mode, so nothing a player runs has it. It exists
     * because the one number worth knowing about a renderer is how long a frame
     * takes on the machine it is running on, and that number cannot be got from
     * Node: the harness there stubs the card out, which is how seventeen
     * milliseconds once hid behind a drawImage that did nothing.
     */
    globalThis.__probe = {
      draw: () => renderer.draw(game.state),
      tris: () => renderer.rt.tris,
      size: () => [renderer.rt.w, renderer.rt.h],
      /**
       * The same frame with the handover to the card taken out.
       *
       * Two numbers rather than one, because they are two different machines'
       * problems. This one is the processor walking the circuit and writing
       * vertices, which is the only part this code can do anything about; the
       * difference between it and `draw` is the card - and on a machine with no
       * card, where these tools run, that difference is a software
       * implementation of one and means nothing at all.
       */
      build: () => {
        const blit = renderer.rt.blit;
        renderer.rt.blit = () => {};
        try { renderer.draw(game.state); } finally { renderer.rt.blit = blit; }
      },
    };
    globalThis.__ready = true;
  }
}

if (new URLSearchParams(location.search).has('tune')) rcTune.open();
if (new URLSearchParams(location.search).has('drift-test')) globalThis.__polydrift = { game, renderer, startRun, player };
