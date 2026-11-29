import './style.css';
import {
  ARMORY_ITEMS,
  ARMORY_ORDER,
  CALL_IN_KEYS,
  CALL_IN_SLOT_COUNT,
  RARITY_COLORS,
  SPECIAL_WEAPON_CATEGORIES,
  WEAPONS,
} from './game/constants';
import { GameEngine } from './game/engine';
import type {
  ArmoryItemDef,
  CallInItemId,
  ControlMode,
  HudSnapshot,
  WeaponSlotIndex,
} from './game/types';

function mustGet<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing required DOM element #${id}`);
  return el as T;
}

const canvas = mustGet<HTMLCanvasElement>('game-canvas');
const hudEl = mustGet<HTMLDivElement>('hud');
const titleOverlay = mustGet<HTMLElement>('title-overlay');
const pauseOverlay = mustGet<HTMLElement>('pause-overlay');
const gameoverOverlay = mustGet<HTMLElement>('gameover-overlay');
const armoryOverlay = mustGet<HTMLElement>('armory-overlay');

const hudWave = mustGet<HTMLSpanElement>('hud-wave');
const hudWaveBar = mustGet<HTMLDivElement>('hud-wave-bar');
const hudPlayerHp = mustGet<HTMLDivElement>('hud-player-hp');
const hudPlayerHpText = mustGet<HTMLSpanElement>('hud-player-hp-text');
const hudCampHp = mustGet<HTMLDivElement>('hud-camp-hp');
const hudCampHpText = mustGet<HTMLSpanElement>('hud-camp-hp-text');

const hudAllies = mustGet<HTMLElement>('hud-allies');
const hudEnemies = mustGet<HTMLElement>('hud-enemies');
const frontlineBlue = mustGet<HTMLDivElement>('frontline-blue');
const frontlinePlayerPin = mustGet<HTMLDivElement>('frontline-player-pin');
const frontlineTankPin = mustGet<HTMLDivElement>('frontline-tank-pin');
const frontlineTitle = mustGet<HTMLSpanElement>('frontline-title');

const hudScore = mustGet<HTMLSpanElement>('hud-score');
const hudKills = mustGet<HTMLSpanElement>('hud-kills');
const hudCombo = mustGet<HTMLSpanElement>('hud-combo');
const btnMute = mustGet<HTMLButtonElement>('btn-mute');
const btnPause = mustGet<HTMLButtonElement>('btn-pause');

const waveBanner = mustGet<HTMLDivElement>('wave-banner');
const waveBannerTitle = mustGet<HTMLDivElement>('wave-banner-title');
const waveBannerSub = mustGet<HTMLDivElement>('wave-banner-sub');
const pickupToast = mustGet<HTMLDivElement>('pickup-toast');

const groundSwapBar = mustGet<HTMLDivElement>('ground-swap-bar');
const groundSwapLabel = mustGet<HTMLSpanElement>('ground-swap-label');
const btnSwapSlot1 = mustGet<HTMLButtonElement>('btn-swap-slot-1');
const btnSwapSlot2 = mustGet<HTMLButtonElement>('btn-swap-slot-2');
const weaponBar = mustGet<HTMLDivElement>('weapon-bar');
const tankBar = mustGet<HTMLDivElement>('tank-bar');
const tankShellsVal = mustGet<HTMLElement>('tank-shells-val');
const tankMgVal = mustGet<HTMLElement>('tank-mg-val');
const callinBar = mustGet<HTMLDivElement>('callin-bar');
const controlsStrip = mustGet<HTMLDivElement>('controls-strip');

const touchControls = mustGet<HTMLDivElement>('touch-controls');
const touchMoveZone = mustGet<HTMLDivElement>('touch-move-zone');
const touchRightZone = mustGet<HTMLDivElement>('touch-right-zone');
const moveStickBase = mustGet<HTMLDivElement>('move-stick-base');
const moveStickKnob = mustGet<HTMLDivElement>('move-stick-knob');
const touchBtnFire = mustGet<HTMLButtonElement>('touch-btn-fire');
const fireStickKnob = mustGet<HTMLDivElement>('fire-stick-knob');
const touchFireLabel = mustGet<HTMLSpanElement>('touch-fire-label');
const touchFireSub = mustGet<HTMLElement>('touch-fire-sub');
const touchBtnPickupSwap = mustGet<HTMLButtonElement>('touch-btn-pickup-swap');
const touchPickupSwapName = mustGet<HTMLElement>('touch-pickup-swap-name');
const touchBtnSwap = mustGet<HTMLButtonElement>('touch-btn-swap');
const touchSwapWep = mustGet<HTMLElement>('touch-swap-wep');
const touchBtnTank = mustGet<HTMLButtonElement>('touch-btn-tank');
const touchBtnRoll = mustGet<HTMLButtonElement>('touch-btn-roll');
const touchBtnFrag = mustGet<HTMLButtonElement>('touch-btn-frag');
const touchFragLabel = mustGet<HTMLSpanElement>('touch-frag-label');
const touchFragCount = mustGet<HTMLElement>('touch-frag-count');

const titleCreditsVal = mustGet<HTMLElement>('title-credits-val');
const titleLoadoutVal = mustGet<HTMLElement>('title-loadout-val');
const titleLoadoutChips = mustGet<HTMLDivElement>('title-loadout-chips');
const titleHighscore = mustGet<HTMLDivElement>('title-highscore');
const titleHighscoreVal = mustGet<HTMLElement>('title-highscore-val');
const titleTouchLegend = mustGet<HTMLDivElement>('title-touch-legend');
const btnOpenArmoryTitle = mustGet<HTMLButtonElement>('btn-open-armory-title');

const btnTitleModeTouch = mustGet<HTMLButtonElement>('btn-title-mode-touch');
const btnTitleModeStick = mustGet<HTMLButtonElement>('btn-title-mode-stick');
const btnPauseModeTouch = mustGet<HTMLButtonElement>('btn-pause-mode-touch');
const btnPauseModeStick = mustGet<HTMLButtonElement>('btn-pause-mode-stick');
const controlModeDesc = mustGet<HTMLParagraphElement>('control-mode-desc');
const btnToggleWeight = mustGet<HTMLButtonElement>('btn-toggle-weight');
const btnToggleAssist = mustGet<HTMLButtonElement>('btn-toggle-assist');

const gameoverReason = mustGet<HTMLParagraphElement>('gameover-reason');
const goCreditsEarned = mustGet<HTMLSpanElement>('go-credits-earned');
const goCreditsTotal = mustGet<HTMLElement>('go-credits-total');
const goScore = mustGet<HTMLSpanElement>('go-score');
const goBest = mustGet<HTMLSpanElement>('go-best');
const goWave = mustGet<HTMLSpanElement>('go-wave');
const goKills = mustGet<HTMLSpanElement>('go-kills');
const goBreakdown = mustGet<HTMLDivElement>('go-breakdown');
const btnOpenArmoryGameover = mustGet<HTMLButtonElement>('btn-open-armory-gameover');

const armoryWallet = mustGet<HTMLSpanElement>('armory-wallet');
const btnCloseArmory = mustGet<HTMLButtonElement>('btn-close-armory');
const btnClearLoadout = mustGet<HTMLButtonElement>('btn-clear-loadout');
const armoryLoadoutGrid = mustGet<HTMLDivElement>('armory-loadout-grid');
const armoryGunsGrid = mustGet<HTMLDivElement>('armory-guns-grid');
const armorySpecialsContainer = mustGet<HTMLDivElement>('armory-specials-container');
const armoryFooterNote = mustGet<HTMLSpanElement>('armory-footer-note');
const btnDeployArmory = mustGet<HTMLButtonElement>('btn-deploy-armory');

interface WeaponSlotUi {
  el: HTMLButtonElement;
  nameEl: HTMLSpanElement;
  ammoEl: HTMLSpanElement;
}

interface CallInSlotUi {
  el: HTMLButtonElement;
  keyEl: HTMLSpanElement;
  nameEl: HTMLSpanElement;
  statusEl: HTMLSpanElement;
}

interface ArmoryLoadoutSlotUi {
  el: HTMLButtonElement;
  nameEl: HTMLSpanElement;
  badgeEl: HTMLSpanElement;
  actionEl: HTMLSpanElement;
}

interface ArmoryCardUi {
  ownedEl: HTMLSpanElement;
  packedEl: HTMLSpanElement;
  buyBtn: HTMLButtonElement;
  packBtn: HTMLButtonElement;
}

const weaponSlotEls: WeaponSlotUi[] = [];
const callInSlotEls: CallInSlotUi[] = [];
const armoryLoadoutSlotEls: ArmoryLoadoutSlotUi[] = [];
const armoryCardRefs = new Map<CallInItemId, ArmoryCardUi>();

let grenadeAmmoEl!: HTMLSpanElement;
let isInTank = false;
let onTankStateChanged: (() => void) | null = null;
let currentControlMode: ControlMode = 'touch_aim';
let isArmoryOpen = false;
let lastPhase = '';
let lastSnapshot: HudSnapshot | null = null;
let engine!: GameEngine;

function bindInstantTap(el: HTMLElement, onTap: () => void): void {
  el.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      document.body.classList.add('is-touch');
      el.classList.add('pressed');
      onTap();
    },
    { passive: false }
  );
  const clear = () => el.classList.remove('pressed');
  el.addEventListener('touchend', clear, { passive: true });
  el.addEventListener('touchcancel', clear, { passive: true });
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    e.preventDefault();
    e.stopPropagation();
    onTap();
  });
}

function detectAndEnableTouchUi(): void {
  const coarse =
    (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
    navigator.maxTouchPoints > 0 ||
    'ontouchstart' in window;
  if (coarse) {
    document.body.classList.add('is-touch');
  }
  window.addEventListener(
    'touchstart',
    () => {
      document.body.classList.add('is-touch');
    },
    { passive: true }
  );
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      document.body.classList.remove('is-touch');
    }
  });
}

interface VirtualStickHandle {
  reset: () => void;
}

interface VirtualStickOptions {
  zoneEl?: HTMLElement;
  isFloating?: boolean;
  onOverflowTouchStart?: (touch: Touch) => void;
}

function bindVirtualStick(
  baseEl: HTMLElement,
  knobEl: HTMLElement,
  onChange: (active: boolean, nx: number, ny: number, distRatio: number) => void,
  options?: VirtualStickOptions
): VirtualStickHandle {
  let activeTouchId: number | null = null;
  let activeMousePointerId: number | null = null;
  let anchorClientX = 0;
  let anchorClientY = 0;

  const targetListenerEl = options?.zoneEl ?? baseEl;

  const updateFromClient = (clientX: number, clientY: number) => {
    const width = baseEl.offsetWidth || 112;
    const maxRadius = Math.max(24, width * 0.38);

    const dx = clientX - anchorClientX;
    const dy = clientY - anchorClientY;
    const rawDist = Math.hypot(dx, dy);

    const clampedDist = Math.min(maxRadius, rawDist);
    const ang = Math.atan2(dy, dx);
    const kx = rawDist > 0.5 ? Math.cos(ang) * clampedDist : 0;
    const ky = rawDist > 0.5 ? Math.sin(ang) * clampedDist : 0;

    knobEl.style.transform = `translate3d(${kx.toFixed(1)}px, ${ky.toFixed(1)}px, 0)`;

    const ratio = clampedDist / maxRadius;
    const deadzone = 0.12;
    if (ratio < deadzone) {
      onChange(true, 0, 0, ratio);
    } else {
      const scaled = (ratio - deadzone) / (1 - deadzone);
      onChange(true, Math.cos(ang) * scaled, Math.sin(ang) * scaled, ratio);
    }
  };

  const reset = () => {
    activeTouchId = null;
    activeMousePointerId = null;
    baseEl.classList.remove('active');
    knobEl.style.transform = 'translate3d(0, 0, 0)';
    if (options?.isFloating) {
      baseEl.style.transform = '';
    }
    onChange(false, 0, 0, 0);
  };

  // True multi-touch tracking by touch.identifier across window so thumbs never drop near screen edges!
  targetListenerEl.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      document.body.classList.add('is-touch');
      const touch = e.changedTouches[0];
      if (!touch) return;
      if (activeTouchId !== null) {
        options?.onOverflowTouchStart?.(touch);
        return;
      }
      activeTouchId = touch.identifier;
      baseEl.classList.add('active');

      if (options?.isFloating && options.zoneEl) {
        // Dynamically anchor base pixel-perfectly under thumb touchdown within the capture zone
        const zoneRect = options.zoneEl.getBoundingClientRect();
        const halfW = (baseEl.offsetWidth || 112) * 0.5;
        const halfH = (baseEl.offsetHeight || 112) * 0.5;
        const clampedX = Math.max(halfW + 4, Math.min(zoneRect.width - halfW - 4, touch.clientX - zoneRect.left));
        const clampedY = Math.max(halfH + 4, Math.min(zoneRect.height - halfH - 4, touch.clientY - zoneRect.top));
        const defaultCenterLeft = baseEl.offsetLeft + halfW;
        const defaultCenterTop = baseEl.offsetTop + halfH;
        const offX = clampedX - defaultCenterLeft;
        const offY = clampedY - defaultCenterTop;
        baseEl.style.transform = `translate3d(${offX.toFixed(1)}px, ${offY.toFixed(1)}px, 0)`;
        anchorClientX = zoneRect.left + clampedX;
        anchorClientY = zoneRect.top + clampedY;
      } else {
        const rect = baseEl.getBoundingClientRect();
        anchorClientX = rect.left + rect.width * 0.5;
        anchorClientY = rect.top + rect.height * 0.5;
      }

      updateFromClient(touch.clientX, touch.clientY);
    },
    { passive: false }
  );

  window.addEventListener(
    'touchmove',
    (e) => {
      if (activeTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === activeTouchId) {
          e.preventDefault();
          updateFromClient(t.clientX, t.clientY);
          break;
        }
      }
    },
    { passive: false }
  );

  const onTouchEnd = (e: TouchEvent) => {
    if (activeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === activeTouchId) {
        reset();
        break;
      }
    }
  };
  window.addEventListener('touchend', onTouchEnd, { passive: true });
  window.addEventListener('touchcancel', onTouchEnd, { passive: true });

  // Non-touch pointer fallback (desktop/stylus emulation)
  baseEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || activeMousePointerId !== null) return;
    e.preventDefault();
    e.stopPropagation();
    activeMousePointerId = e.pointerId;
    baseEl.classList.add('active');
    try {
      baseEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
    const rect = baseEl.getBoundingClientRect();
    anchorClientX = rect.left + rect.width * 0.5;
    anchorClientY = rect.top + rect.height * 0.5;
    updateFromClient(e.clientX, e.clientY);
  });

  baseEl.addEventListener('pointermove', (e) => {
    if (activeMousePointerId === null || e.pointerId !== activeMousePointerId) return;
    e.preventDefault();
    updateFromClient(e.clientX, e.clientY);
  });

  const endMousePointer = (e: PointerEvent) => {
    if (activeMousePointerId === null || e.pointerId !== activeMousePointerId) return;
    reset();
  };
  baseEl.addEventListener('pointerup', endMousePointer);
  baseEl.addEventListener('pointercancel', endMousePointer);
  baseEl.addEventListener('lostpointercapture', () => {
    if (activeMousePointerId !== null) reset();
  });

  return { reset };
}

function buildWeaponBar(onSelectSlot: (slot: WeaponSlotIndex) => void): void {
  weaponBar.innerHTML = '';
  weaponSlotEls.length = 0;

  const slots: WeaponSlotIndex[] = [0, 1, 2];
  for (const slotIdx of slots) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = slotIdx === 0 ? 'weapon-slot active' : 'weapon-slot locked';
    btn.title = slotIdx === 0 ? 'M1911 Pistol (Key 1)' : `Heavy Weapon Slot ${slotIdx + 1} (Key ${slotIdx + 1})`;

    const keySpan = document.createElement('span');
    keySpan.className = 'slot-key';
    keySpan.textContent = String(slotIdx + 1);

    const nameSpan = document.createElement('span');
    nameSpan.className = 'slot-name';
    nameSpan.textContent = slotIdx === 0 ? 'PISTOL' : 'EMPTY';

    const ammoSpan = document.createElement('span');
    ammoSpan.className = 'slot-ammo';
    ammoSpan.textContent = slotIdx === 0 ? '∞' : '—';

    btn.append(keySpan, nameSpan, ammoSpan);
    bindInstantTap(btn, () => onSelectSlot(slotIdx));
    weaponBar.appendChild(btn);
    weaponSlotEls.push({ el: btn, nameEl: nameSpan, ammoEl: ammoSpan });
  }

  // Grenade indicator slot (desktop HUD)
  const gSlot = document.createElement('div');
  gSlot.className = 'weapon-slot grenade-slot';
  gSlot.title = 'Frag Grenades (Right-Click or G)';
  gSlot.innerHTML =
    '<span class="slot-key">RMB/G</span><span class="slot-name">FRAGS</span><span class="slot-ammo" id="slot-grenade-ammo">4</span>';
  weaponBar.appendChild(gSlot);
  grenadeAmmoEl = mustGet<HTMLSpanElement>('slot-grenade-ammo');
}

function buildCallInBar(onDeploy: (slotIndex: number) => void): void {
  callinBar.innerHTML = '';
  callInSlotEls.length = 0;

  for (let i = 0; i < CALL_IN_SLOT_COUNT; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'callin-slot empty';
    btn.title = `Call-In Slot ${i + 1} (Key ${CALL_IN_KEYS[i]})`;

    const keySpan = document.createElement('span');
    keySpan.className = 'slot-key callin-key';
    keySpan.textContent = CALL_IN_KEYS[i];

    const nameSpan = document.createElement('span');
    nameSpan.className = 'callin-name';
    nameSpan.textContent = '—';

    const statusSpan = document.createElement('span');
    statusSpan.className = 'callin-status';
    statusSpan.textContent = 'EMPTY';

    btn.append(keySpan, nameSpan, statusSpan);
    bindInstantTap(btn, () => onDeploy(i));
    callinBar.appendChild(btn);
    callInSlotEls.push({
      el: btn,
      keyEl: keySpan,
      nameEl: nameSpan,
      statusEl: statusSpan,
    });
  }
}

function createArmoryCatalogCard(item: ArmoryItemDef): HTMLElement {
  const card = document.createElement('article');
  card.className = 'armory-item-card';
  card.style.setProperty('--item-accent', item.accentColor);

  const head = document.createElement('div');
  head.className = 'armory-item-head';

  const nameEl = document.createElement('h4');
  nameEl.className = 'armory-item-name';
  nameEl.textContent = item.name;

  const badgeEl = document.createElement('span');
  badgeEl.className = 'armory-item-badge';
  const badgeColor = item.specialCategory
    ? SPECIAL_WEAPON_CATEGORIES[item.specialCategory].accent
    : RARITY_COLORS[item.rarity].primary;
  badgeEl.style.setProperty('--badge-color', badgeColor);
  badgeEl.textContent = item.specialCategoryLabel ?? RARITY_COLORS[item.rarity].label;

  head.append(nameEl, badgeEl);

  const ammoEl = document.createElement('div');
  ammoEl.className = 'armory-item-ammo';
  ammoEl.textContent = item.ammoSummary;

  const descEl = document.createElement('p');
  descEl.className = 'armory-item-desc';
  descEl.textContent = item.description;

  const stockRow = document.createElement('div');
  stockRow.className = 'armory-item-stock-row';

  const ownedEl = document.createElement('span');
  ownedEl.className = 'armory-owned-pill';
  ownedEl.textContent = 'OWNED: x0';

  const packedEl = document.createElement('span');
  packedEl.className = 'armory-packed-pill hidden';
  packedEl.textContent = 'PACKED: x0';

  stockRow.append(ownedEl, packedEl);

  const actions = document.createElement('div');
  actions.className = 'armory-item-actions';

  const buyBtn = document.createElement('button');
  buyBtn.type = 'button';
  buyBtn.className = 'armory-buy-btn';
  buyBtn.textContent = `BUY • ${item.cost} CR`;
  buyBtn.addEventListener('click', () => {
    engine?.buyArmoryItem(item.id);
  });

  const packBtn = document.createElement('button');
  packBtn.type = 'button';
  packBtn.className = 'armory-pack-btn';
  packBtn.textContent = '+ PACK';
  packBtn.addEventListener('click', () => {
    engine?.stageLoadoutItem(item.id);
  });

  actions.append(buyBtn, packBtn);
  card.append(head, ammoEl, descEl, stockRow, actions);

  armoryCardRefs.set(item.id, {
    ownedEl,
    packedEl,
    buyBtn,
    packBtn,
  });

  return card;
}

function buildArmoryUi(): void {
  armoryLoadoutGrid.innerHTML = '';
  armoryGunsGrid.innerHTML = '';
  armorySpecialsContainer.innerHTML = '';
  armoryLoadoutSlotEls.length = 0;
  armoryCardRefs.clear();

  for (let i = 0; i < CALL_IN_SLOT_COUNT; i++) {
    const slotBtn = document.createElement('button');
    slotBtn.type = 'button';
    slotBtn.className = 'armory-slot-card empty';

    const topRow = document.createElement('div');
    topRow.className = 'armory-slot-top';
    const slotNum = document.createElement('span');
    slotNum.className = 'armory-slot-num';
    slotNum.textContent = `SLOT ${i + 1}`;
    const slotKey = document.createElement('span');
    slotKey.className = 'armory-slot-key';
    slotKey.textContent = `[Key ${CALL_IN_KEYS[i]}]`;
    topRow.append(slotNum, slotKey);

    const nameEl = document.createElement('span');
    nameEl.className = 'armory-slot-name';
    nameEl.textContent = 'EMPTY SLOT';

    const badgeEl = document.createElement('span');
    badgeEl.className = 'armory-slot-badge hidden';

    const actionEl = document.createElement('span');
    actionEl.className = 'armory-slot-action';
    actionEl.textContent = 'EMPTY';

    slotBtn.append(topRow, nameEl, badgeEl, actionEl);
    slotBtn.addEventListener('click', () => {
      engine?.unstageLoadoutSlot(i);
    });
    armoryLoadoutGrid.appendChild(slotBtn);
    armoryLoadoutSlotEls.push({
      el: slotBtn,
      nameEl,
      badgeEl,
      actionEl,
    });
  }

  // Group 1: Firearms (superCategory === 'gun')
  for (const id of ARMORY_ORDER) {
    const item = ARMORY_ITEMS[id];
    if (item.superCategory === 'gun') {
      armoryGunsGrid.appendChild(createArmoryCatalogCard(item));
    }
  }

  // Group 2: Special Weapons, sub-labeled with SPECIAL_WEAPON_CATEGORIES
  const armoredCat = SPECIAL_WEAPON_CATEGORIES.armored_vehicle;
  const subSection = document.createElement('div');
  subSection.className = 'special-category-block';

  const subBar = document.createElement('div');
  subBar.className = 'special-category-bar';
  subBar.style.setProperty('--subcat-accent', armoredCat.accent);
  subBar.innerHTML = `<span class="special-subcat-badge">${armoredCat.badge}</span><span class="special-subcat-label">${armoredCat.label}</span>`;

  const specialsGrid = document.createElement('div');
  specialsGrid.className = 'armory-catalog-grid';

  for (const id of ARMORY_ORDER) {
    const item = ARMORY_ITEMS[id];
    if (item.superCategory === 'special_weapon') {
      specialsGrid.appendChild(createArmoryCatalogCard(item));
    }
  }

  // Non-interactive muted taxonomy showcase card for upcoming Special Weapon categories
  const classifiedCard = document.createElement('article');
  classifiedCard.className = 'armory-item-card classified-card';
  classifiedCard.setAttribute('aria-disabled', 'true');
  classifiedCard.innerHTML =
    '<div class="armory-item-head">' +
    '<h4 class="armory-item-name">MISSILE TANK &amp; FIRE SUPPORT</h4>' +
    `<span class="armory-item-badge classified-badge">${SPECIAL_WEAPON_CATEGORIES.fire_support.badge}</span>` +
    '</div>' +
    `<div class="armory-item-ammo">${SPECIAL_WEAPON_CATEGORIES.fire_support.label} • ${SPECIAL_WEAPON_CATEGORIES.tactical_deploy.label}</div>` +
    '<p class="armory-item-desc">Multi-tube rocket armor, off-map artillery salvos, and tactical deployables locked by High Command.</p>' +
    '<div class="classified-pill">CLASSIFIED / COMING SOON</div>';

  specialsGrid.appendChild(classifiedCard);
  subSection.append(subBar, specialsGrid);
  armorySpecialsContainer.appendChild(subSection);
}

function syncOverlayVisibility(phase: HudSnapshot['phase']): void {
  if (phase === 'playing' || phase === 'paused') {
    isArmoryOpen = false;
  }
  armoryOverlay.classList.toggle('hidden', !isArmoryOpen);
  titleOverlay.classList.toggle('hidden', phase !== 'title' || isArmoryOpen);
  pauseOverlay.classList.toggle('hidden', phase !== 'paused');
  gameoverOverlay.classList.toggle('hidden', phase !== 'gameover' || isArmoryOpen);
  hudEl.classList.toggle('hidden', phase === 'title');
  touchControls.classList.toggle('hidden', phase !== 'playing');
  canvas.classList.toggle('playing-cursor', phase === 'playing');
}

function openArmory(): void {
  if (!lastSnapshot) return;
  if (lastSnapshot.phase !== 'title' && lastSnapshot.phase !== 'gameover') return;
  isArmoryOpen = true;
  syncOverlayVisibility(lastSnapshot.phase);
  syncMetaAndArmoryUi(lastSnapshot);
}

function closeArmory(): void {
  if (!isArmoryOpen) return;
  isArmoryOpen = false;
  if (lastSnapshot) {
    syncOverlayVisibility(lastSnapshot.phase);
  } else {
    armoryOverlay.classList.add('hidden');
  }
}

function syncControlModeUi(h: HudSnapshot): void {
  const modeChanged = currentControlMode !== h.controlMode;
  currentControlMode = h.controlMode;
  const isTwinStick = h.controlMode === 'twin_stick';
  document.body.classList.toggle('control-mode-twin-stick', isTwinStick);
  document.body.classList.toggle('control-mode-touch-aim', !isTwinStick);

  btnTitleModeTouch.classList.toggle('active', !isTwinStick);
  btnTitleModeStick.classList.toggle('active', isTwinStick);
  btnPauseModeTouch.classList.toggle('active', !isTwinStick);
  btnPauseModeStick.classList.toggle('active', isTwinStick);

  const weightLabels = {
    responsive: 'SNAPPY',
    balanced: 'BALANCED',
    heavy: 'HEAVY',
  };
  btnToggleWeight.textContent = `AIM WEIGHT: ${weightLabels[h.aimWeight] || 'BALANCED'}`;
  btnToggleAssist.textContent = `MAGNETISM: ${h.aimAssist ? 'ON' : 'OFF'}`;

  if (isTwinStick) {
    controlModeDesc.textContent =
      'Mobile: Hold the corner FIRE stick for Smart Auto-Lock, or drag it for 360° manual aim.';
  } else {
    controlModeDesc.textContent =
      'Mobile: Touch & hold directly on any enemy or spot on the battlefield to aim and auto-fire.';
  }

  if (modeChanged || titleTouchLegend.dataset.mode !== h.controlMode) {
    titleTouchLegend.dataset.mode = h.controlMode;
    if (isTwinStick) {
      titleTouchLegend.innerHTML =
        '<span><strong>Left Stick</strong> Move &amp; Kite</span>' +
        '<span><strong>Fire Stick</strong> Hold Auto-Aim • Drag Aim</span>' +
        '<span><strong>Frag</strong> Tap Auto • Drag Ring</span>';
    } else {
      titleTouchLegend.innerHTML =
        '<span><strong>Left Stick</strong> Move &amp; Kite</span>' +
        '<span><strong>Touch Battlefield</strong> Aim &amp; Auto-Fire</span>' +
        '<span><strong>Frag</strong> Tap Auto • Drag Ring</span>';
    }
  }
}

function syncMetaAndArmoryUi(h: HudSnapshot): void {
  const packedCounts: Record<CallInItemId, number> = {
    shotgun: 0,
    rifle: 0,
    minigun: 0,
    rocket: 0,
    battle_tank: 0,
  };
  let totalPacked = 0;
  const chipParts: string[] = [];

  for (let i = 0; i < CALL_IN_SLOT_COUNT; i++) {
    const itemId = h.armoryLoadout[i] ?? null;
    if (itemId !== null) {
      packedCounts[itemId] = (packedCounts[itemId] ?? 0) + 1;
      totalPacked++;
      const def = ARMORY_ITEMS[itemId];
      chipParts.push(
        `<span class="staged-mini-chip" style="--chip-accent:${def.accentColor}"><strong>[${CALL_IN_KEYS[i]}]</strong> ${def.shortName}</span>`
      );
    }
  }

  const hasEmptySlot = totalPacked < CALL_IN_SLOT_COUNT;
  const creditsFormatted = `${h.armoryCredits.toLocaleString()} CR`;

  // Title requisition summary
  titleCreditsVal.textContent = creditsFormatted;
  titleLoadoutVal.textContent = `${totalPacked}/${CALL_IN_SLOT_COUNT} PACKED`;
  const loadoutSig = h.armoryLoadout.map((x) => x ?? '_').join(',');
  if (titleLoadoutChips.dataset.sig !== loadoutSig) {
    titleLoadoutChips.dataset.sig = loadoutSig;
    titleLoadoutChips.innerHTML = chipParts.join('');
    titleLoadoutChips.classList.toggle('hidden', totalPacked === 0);
  }

  if (h.highScore > 0) {
    titleHighscore.classList.remove('hidden');
    titleHighscoreVal.textContent = h.highScore.toLocaleString();
  } else {
    titleHighscore.classList.add('hidden');
  }

  // Game Over credits earned banner
  if (h.phase === 'gameover') {
    goCreditsEarned.textContent = h.lastRunCreditsEarned.toLocaleString();
    goCreditsTotal.textContent = creditsFormatted;
  }

  // Armory modal live state
  armoryWallet.textContent = creditsFormatted;
  btnClearLoadout.disabled = totalPacked === 0;
  armoryFooterNote.textContent =
    totalPacked > 0
      ? `PACKED: ${totalPacked}/${CALL_IN_SLOT_COUNT} CALL-INS READY (KEYS 4–8 IN BATTLE) • UNUSED ITEMS STAY SAFE`
      : '0/5 CALL-INS PACKED • BUY OR PACK GEAR ABOVE, OR DEPLOY WITH PISTOL';

  for (let i = 0; i < CALL_IN_SLOT_COUNT; i++) {
    const slotUi = armoryLoadoutSlotEls[i];
    if (!slotUi) continue;
    const itemId = h.armoryLoadout[i] ?? null;
    if (itemId === null) {
      slotUi.el.classList.add('empty');
      slotUi.el.classList.remove('filled');
      slotUi.el.disabled = true;
      slotUi.el.style.removeProperty('--slot-accent');
      slotUi.nameEl.textContent = 'EMPTY SLOT';
      slotUi.badgeEl.classList.add('hidden');
      slotUi.actionEl.textContent = 'EMPTY';
    } else {
      const item = ARMORY_ITEMS[itemId];
      slotUi.el.classList.remove('empty');
      slotUi.el.classList.add('filled');
      slotUi.el.disabled = false;
      slotUi.el.style.setProperty('--slot-accent', item.accentColor);
      slotUi.nameEl.textContent = item.shortName;
      slotUi.badgeEl.classList.remove('hidden');
      slotUi.badgeEl.textContent = item.specialCategory
        ? SPECIAL_WEAPON_CATEGORIES[item.specialCategory].badge
        : RARITY_COLORS[item.rarity].label;
      slotUi.actionEl.textContent = '× REMOVE';
    }
  }

  for (const id of ARMORY_ORDER) {
    const ref = armoryCardRefs.get(id);
    if (!ref) continue;
    const item = ARMORY_ITEMS[id];
    const ownedStock = h.armoryStock[id] ?? 0;
    const packedCount = packedCounts[id] ?? 0;

    ref.ownedEl.textContent = `OWNED: x${ownedStock}`;
    ref.ownedEl.classList.toggle('has-stock', ownedStock > 0);
    if (packedCount > 0) {
      ref.packedEl.classList.remove('hidden');
      ref.packedEl.textContent = `PACKED: x${packedCount}`;
    } else {
      ref.packedEl.classList.add('hidden');
    }

    ref.buyBtn.disabled = h.armoryCredits < item.cost;
    const canPack = ownedStock > packedCount && hasEmptySlot;
    ref.packBtn.disabled = !canPack;
    ref.packBtn.textContent = !hasEmptySlot && ownedStock > packedCount ? 'SLOTS FULL' : '+ PACK';
  }
}

function renderHud(h: HudSnapshot): void {
  lastSnapshot = h;

  const wasInTank = isInTank;
  isInTank = h.inTank;
  if (wasInTank !== isInTank) {
    onTankStateChanged?.();
  }

  if (h.phase !== lastPhase) {
    lastPhase = h.phase;
  }
  syncOverlayVisibility(h.phase);
  syncControlModeUi(h);

  if (h.phase === 'title' || h.phase === 'gameover') {
    syncMetaAndArmoryUi(h);
  }

  if (h.phase === 'title') return;

  // Vitals & Wave
  hudWave.textContent = `WAVE ${h.wave}`;
  hudWaveBar.style.width = `${Math.round(h.waveProgress * 100)}%`;

  const pRatio = Math.max(0, Math.min(1, h.playerHp / h.playerMaxHp));
  hudPlayerHp.style.width = `${Math.round(pRatio * 100)}%`;
  hudPlayerHp.classList.toggle('low', pRatio < 0.3);
  hudPlayerHpText.textContent = String(h.playerHp);

  const cRatio = Math.max(0, Math.min(1, h.campHp / h.campMaxHp));
  hudCampHp.style.width = `${Math.round(cRatio * 100)}%`;
  hudCampHpText.textContent = String(h.campHp);

  // Frontline
  hudAllies.textContent = String(h.alliesCount);
  hudEnemies.textContent = String(h.enemiesCount);
  frontlineTitle.textContent = `SECTOR ${h.sector}`;
  frontlineBlue.style.width = `${Math.round(h.frontlineRatio * 100)}%`;
  frontlinePlayerPin.style.left = `${Math.round(h.playerRatio * 100)}%`;
  if (h.tankRatio !== null) {
    frontlineTankPin.classList.remove('hidden');
    frontlineTankPin.style.left = `${Math.round(h.tankRatio * 100)}%`;
  } else {
    frontlineTankPin.classList.add('hidden');
  }

  // Score & Kills
  hudScore.textContent = h.score.toLocaleString();
  hudKills.textContent = String(h.kills);
  if (h.combo > 1 && h.comboTimer > 0) {
    hudCombo.classList.remove('hidden');
    hudCombo.textContent = `x${h.combo}`;
  } else {
    hudCombo.classList.add('hidden');
  }

  btnMute.textContent = h.muted ? 'SFX OFF' : 'SFX ON';
  btnPause.textContent = h.phase === 'paused' ? 'RESUME' : 'PAUSE';

  // Wave banner
  if (h.waveBannerAlpha > 0.02) {
    waveBanner.classList.remove('hidden');
    waveBanner.style.opacity = String(Math.min(1, h.waveBannerAlpha));
    waveBannerTitle.textContent = h.waveBannerText;
    waveBannerSub.textContent = h.waveBannerSub;
  } else {
    waveBanner.classList.add('hidden');
  }

  // Toast
  if (h.pickupToastTimer > 0.05 && h.pickupToast) {
    pickupToast.classList.remove('hidden');
    pickupToast.textContent = h.pickupToast;
    pickupToast.style.opacity = String(Math.min(1, h.pickupToastTimer * 1.4));
  } else {
    pickupToast.classList.add('hidden');
  }

  // Weapon Bar vs Tank Controls Bar
  weaponBar.classList.toggle('hidden', h.inTank);
  tankBar.classList.toggle('hidden', !h.inTank);
  controlsStrip.classList.toggle('hidden', h.inTank);

  if (h.inTank) {
    tankShellsVal.textContent = `${h.tankShells}/${h.tankMaxShells}`;
    tankShellsVal.classList.toggle('low', h.tankShells <= 3);
    tankMgVal.textContent = `${h.tankMgAmmo}/${h.tankMaxMgAmmo}`;
    tankMgVal.classList.toggle('low', h.tankMgAmmo <= 40);
  }

  // Ground Weapon Crate Swap Bar (2-slot choice strip on Desktop & Mobile + Thumb Arc TAKE button)
  const showSwapPrompt = h.swapPrompt !== null && !h.inTank;
  groundSwapBar.classList.toggle('hidden', !showSwapPrompt);
  touchBtnPickupSwap.classList.toggle('hidden', !showSwapPrompt);
  if (h.swapPrompt && !h.inTank) {
    const swapAccent = ARMORY_ITEMS[h.swapPrompt.weaponId].accentColor;
    const isTouchUi = document.body.classList.contains('is-touch');
    const s1Id = h.weaponSlots[1];
    const s2Id = h.weaponSlots[2];
    const s1Name = s1Id ? WEAPONS[s1Id].shortName : 'SLOT 2';
    const s2Name = s2Id ? WEAPONS[s2Id].shortName : 'SLOT 3';

    groundSwapBar.style.setProperty('--swap-accent', swapAccent);
    groundSwapLabel.textContent = `${h.swapPrompt.shortName} (+${h.swapPrompt.grantAmmo}) →`;

    const s1Primary = h.swapPrompt.replaceSlot === 1;
    btnSwapSlot1.textContent = !isTouchUi && s1Primary ? `[F] ↻ ${s1Name}` : `↻ ${s1Name}`;
    btnSwapSlot1.classList.toggle('primary-choice', s1Primary);

    const s2Primary = h.swapPrompt.replaceSlot === 2;
    btnSwapSlot2.textContent = !isTouchUi && s2Primary ? `[F] ↻ ${s2Name}` : `↻ ${s2Name}`;
    btnSwapSlot2.classList.toggle('primary-choice', s2Primary);

    touchBtnPickupSwap.style.setProperty('--swap-accent', swapAccent);
    touchPickupSwapName.textContent = h.swapPrompt.shortName;
  }

  // Mobile dynamic radial thumb-arc buttons
  touchRightZone.classList.toggle('in-tank-cluster', h.inTank);
  touchRightZone.classList.toggle('both-prompts', !h.inTank && h.tankPrompt && showSwapPrompt);

  touchBtnSwap.classList.toggle('hidden', h.inTank);
  const hasAltWeapon = h.nextWeaponId !== h.activeWeapon;
  touchBtnSwap.classList.toggle('single-wep', !hasAltWeapon);
  const nextDef = WEAPONS[h.nextWeaponId];
  touchSwapWep.textContent = nextDef ? nextDef.shortName : 'PISTOL';

  touchBtnTank.classList.toggle('hidden', !h.inTank && !h.tankPrompt);
  touchBtnTank.textContent = h.inTank ? 'EXIT' : 'TANK';
  touchBtnRoll.classList.toggle('hidden', h.inTank);
  touchBtnFrag.classList.toggle('coax-mode', h.inTank);
  touchBtnFire.classList.toggle('tank-fire-mode', h.inTank);
  if (h.inTank) {
    touchFragLabel.textContent = 'MG';
    touchFragCount.textContent = String(h.tankMgAmmo);
    touchFireLabel.textContent = 'CANNON';
    touchFireSub.textContent =
      h.touchAimMode === 'manual'
        ? `AIM • 75MM (${h.tankShells})`
        : h.touchAimMode === 'auto'
          ? `AUTO • 75MM (${h.tankShells})`
          : `75MM • ${h.tankShells}`;
  } else {
    touchFragLabel.textContent = 'FRAG';
    touchFragCount.textContent = String(h.grenades);
    touchFireLabel.textContent = 'FIRE';
    const wepShort = WEAPONS[h.activeWeapon].shortName;
    touchFireSub.textContent =
      h.touchAimMode === 'manual' ? `AIM • ${wepShort}` : h.touchAimMode === 'auto' ? `AUTO • ${wepShort}` : wepShort;
  }

  // 3-Slot Weapon Bar update
  const slotIndices: WeaponSlotIndex[] = [0, 1, 2];
  for (const slotIdx of slotIndices) {
    const slotUi = weaponSlotEls[slotIdx];
    if (!slotUi) continue;
    const isActive = h.activeSlot === slotIdx;
    if (slotIdx === 0) {
      slotUi.nameEl.textContent = 'PISTOL';
      slotUi.ammoEl.textContent = '∞';
      slotUi.el.classList.toggle('active', isActive);
      slotUi.el.classList.remove('locked', 'depleted');
      slotUi.el.style.removeProperty('--slot-accent');
    } else {
      const wepId = h.weaponSlots[slotIdx];
      if (wepId === null) {
        slotUi.nameEl.textContent = 'EMPTY';
        slotUi.ammoEl.textContent = '—';
        slotUi.el.classList.toggle('active', isActive);
        slotUi.el.classList.add('locked');
        slotUi.el.classList.remove('depleted');
        slotUi.el.style.removeProperty('--slot-accent');
      } else {
        const def = WEAPONS[wepId];
        const ammo = h.ammo[wepId] ?? 0;
        slotUi.nameEl.textContent = def.shortName;
        slotUi.ammoEl.textContent = `${ammo}/${def.maxAmmo}`;
        slotUi.el.classList.toggle('active', isActive);
        slotUi.el.classList.remove('locked');
        slotUi.el.classList.toggle('depleted', ammo <= 0);
        slotUi.el.style.setProperty('--slot-accent', ARMORY_ITEMS[wepId].accentColor);
      }
    }
  }
  grenadeAmmoEl.textContent = `${h.grenades}/${h.maxGrenades}`;

  // 5-Slot Tactical Call-In Bar update (visible even in tank; hidden only when 0 call-ins brought)
  const anyCallInBrought = h.callInSlots.some((s) => s.itemId !== null);
  document.body.classList.toggle('has-callins', anyCallInBrought && h.phase === 'playing');
  callinBar.classList.toggle('hidden', !anyCallInBrought);
  if (anyCallInBrought) {
    for (let i = 0; i < CALL_IN_SLOT_COUNT; i++) {
      const ui = callInSlotEls[i];
      const slot = h.callInSlots[i];
      if (!ui) continue;
      ui.keyEl.textContent = slot ? slot.key : CALL_IN_KEYS[i];

      if (!slot || slot.itemId === null) {
        ui.el.className = 'callin-slot empty';
        ui.el.setAttribute('aria-disabled', 'true');
        ui.el.style.removeProperty('--callin-accent');
        ui.nameEl.textContent = '—';
        ui.statusEl.textContent = 'EMPTY';
      } else if (slot.deployed) {
        const item = ARMORY_ITEMS[slot.itemId];
        ui.el.className = 'callin-slot deployed';
        ui.el.setAttribute('aria-disabled', 'true');
        ui.el.style.setProperty('--callin-accent', item.accentColor);
        ui.nameEl.textContent = item.shortName;
        ui.statusEl.textContent = 'USED';
      } else {
        const item = ARMORY_ITEMS[slot.itemId];
        const isBlocked = Boolean(slot.blockedReason);
        ui.el.className = isBlocked ? 'callin-slot ready blocked' : 'callin-slot ready';
        ui.el.setAttribute('aria-disabled', isBlocked ? 'true' : 'false');
        ui.el.style.setProperty('--callin-accent', item.accentColor);
        ui.nameEl.textContent = item.shortName;
        ui.statusEl.textContent = slot.blockedReason ?? 'DROP';
      }
    }
  }

  // Game Over Debrief
  if (h.phase === 'gameover') {
    gameoverReason.textContent = h.gameOverReason;
    goScore.textContent = h.score.toLocaleString();
    goBest.textContent = h.highScore.toLocaleString();
    goWave.textContent = String(h.wave);
    goKills.textContent = String(h.kills);

    const mins = Math.floor(h.timeSurvived / 60);
    const secs = Math.floor(h.timeSurvived % 60);
    const chips: [string, string | number][] = [
      ['Time', `${mins}:${secs.toString().padStart(2, '0')}`],
      ['Barracks Conquered', h.barracksConquered],
      ['Sector Reached', h.sector],
      ['Footmen', h.breakdown.footman],
      ['Archers', h.breakdown.archer],
      ['Spearmen', h.breakdown.spearman],
      ['Knights', h.breakdown.knight],
      ['Cavalry', h.breakdown.cavalry],
      ['Siege/Boss', h.breakdown.siege_ram + h.breakdown.warlord],
      ['Tank Crushes', h.breakdown.roadkills],
    ];
    const breakdownHtml = chips
      .filter(([, val]) => val !== 0)
      .map(([label, val]) => `<span class="breakdown-chip">${label}: <strong>${val}</strong></span>`)
      .join('');
    if (goBreakdown.dataset.sig !== breakdownHtml) {
      goBreakdown.dataset.sig = breakdownHtml;
      goBreakdown.innerHTML = breakdownHtml;
    }
  }
}

detectAndEnableTouchUi();
buildWeaponBar((slotIdx) => engine?.selectWeaponSlot(slotIdx));
buildCallInBar((slotIdx) => {
  engine?.deployCallIn(slotIdx);
});
buildArmoryUi();
engine = new GameEngine(canvas, renderHud);

// Wire Direct Battlefield Touch-to-Shoot (touch & hold anywhere on battlefield to aim & auto-fire)
let battlefieldAimTouchId: number | null = null;

const stopBattlefieldAimTouch = () => {
  battlefieldAimTouchId = null;
  engine.setTouchAimPoint(false);
};

const claimBattlefieldAimTouch = (touch: Touch) => {
  if (lastPhase !== 'playing' || currentControlMode !== 'touch_aim' || battlefieldAimTouchId !== null) return;
  battlefieldAimTouchId = touch.identifier;
  engine.setTouchAimPoint(true, touch.clientX, touch.clientY);
};

canvas.addEventListener(
  'touchstart',
  (e) => {
    document.body.classList.add('is-touch');
    if (lastPhase !== 'playing' || currentControlMode !== 'touch_aim') return;
    e.preventDefault();
    if (battlefieldAimTouchId !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    claimBattlefieldAimTouch(t);
  },
  { passive: false }
);

window.addEventListener(
  'touchmove',
  (e) => {
    if (battlefieldAimTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === battlefieldAimTouchId) {
        e.preventDefault();
        engine.setTouchAimPoint(true, t.clientX, t.clientY);
        break;
      }
    }
  },
  { passive: false }
);

const endBattlefieldAimTouch = (e: TouchEvent) => {
  if (battlefieldAimTouchId === null) return;
  for (let i = 0; i < e.changedTouches.length; i++) {
    if (e.changedTouches[i].identifier === battlefieldAimTouchId) {
      stopBattlefieldAimTouch();
      break;
    }
  }
};
window.addEventListener('touchend', endBattlefieldAimTouch, { passive: true });
window.addEventListener('touchcancel', endBattlefieldAimTouch, { passive: true });

// Wire multi-touch Left Move Joystick (decoupled from aim during combat so kiting is effortless!)
const moveStick = bindVirtualStick(
  moveStickBase,
  moveStickKnob,
  (active, nx, ny) => {
    if (!active) {
      engine.setTouchMove(0, 0);
    } else {
      engine.setTouchMove(nx, ny);
    }
  },
  {
    zoneEl: touchMoveZone,
    isFloating: true,
    onOverflowTouchStart: (touch) => {
      // If left thumb is already steering, a second tap inside the move zone shoots directly at that spot!
      claimBattlefieldAimTouch(touch);
    },
  }
);

// Wire Right FIRE Stick (active in Twin-Stick mode: Hold for Smart Auto-Lock, Drag for 360° manual aim)
let fireTouchId: number | null = null;
let fireMousePointerId: number | null = null;
let fireAnchorX = 0;
let fireAnchorY = 0;
let fireDragging = false;

const stopTouchFire = () => {
  fireTouchId = null;
  fireMousePointerId = null;
  fireDragging = false;
  touchBtnFire.classList.remove('pressed', 'dragging');
  fireStickKnob.style.transform = 'translate3d(0px, 0px, 0px)';
  engine.setTouchFireControl(false, false, 0, 0);
};

const updateFireStickFromClient = (clientX: number, clientY: number) => {
  if (currentControlMode !== 'twin_stick') return;

  const dx = clientX - fireAnchorX;
  const dy = clientY - fireAnchorY;
  const dist = Math.hypot(dx, dy);
  const maxTravel = Math.max(24, (touchBtnFire.offsetWidth || 112) * 0.34);

  if (!fireDragging && dist >= 16) {
    fireDragging = true;
  }

  if (fireDragging) {
    const clamped = Math.min(maxTravel, dist);
    const ang = Math.atan2(dy, dx);
    const kx = Math.cos(ang) * clamped;
    const ky = Math.sin(ang) * clamped;
    fireStickKnob.style.transform = `translate3d(${kx.toFixed(1)}px, ${ky.toFixed(1)}px, 0px)`;
    touchBtnFire.classList.add('dragging');
    engine.setTouchFireControl(true, true, Math.cos(ang), Math.sin(ang));
  } else {
    fireStickKnob.style.transform = 'translate3d(0px, 0px, 0px)';
    touchBtnFire.classList.remove('dragging');
    engine.setTouchFireControl(true, false, 0, 0);
  }
};

touchBtnFire.addEventListener(
  'touchstart',
  (e) => {
    e.preventDefault();
    e.stopPropagation();
    document.body.classList.add('is-touch');
    if (fireTouchId !== null || currentControlMode !== 'twin_stick') return;
    const t = e.changedTouches[0];
    if (!t) return;
    fireTouchId = t.identifier;
    fireAnchorX = t.clientX;
    fireAnchorY = t.clientY;
    fireDragging = false;
    touchBtnFire.classList.add('pressed');
    updateFireStickFromClient(t.clientX, t.clientY);
  },
  { passive: false }
);

window.addEventListener(
  'touchmove',
  (e) => {
    if (fireTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === fireTouchId) {
        e.preventDefault();
        updateFireStickFromClient(t.clientX, t.clientY);
        break;
      }
    }
  },
  { passive: false }
);

const endFireTouch = (e: TouchEvent) => {
  if (fireTouchId === null) return;
  for (let i = 0; i < e.changedTouches.length; i++) {
    if (e.changedTouches[i].identifier === fireTouchId) {
      stopTouchFire();
      break;
    }
  }
};
window.addEventListener('touchend', endFireTouch, { passive: true });
window.addEventListener('touchcancel', endFireTouch, { passive: true });

touchBtnFire.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' || fireMousePointerId !== null || currentControlMode !== 'twin_stick') return;
  e.preventDefault();
  e.stopPropagation();
  fireMousePointerId = e.pointerId;
  fireAnchorX = e.clientX;
  fireAnchorY = e.clientY;
  fireDragging = false;
  touchBtnFire.classList.add('pressed');
  try {
    touchBtnFire.setPointerCapture(e.pointerId);
  } catch {}
  updateFireStickFromClient(e.clientX, e.clientY);
});

touchBtnFire.addEventListener('pointermove', (e) => {
  if (fireMousePointerId === null || e.pointerId !== fireMousePointerId) return;
  e.preventDefault();
  updateFireStickFromClient(e.clientX, e.clientY);
});

const endFireMouse = (e: PointerEvent) => {
  if (fireMousePointerId === null || e.pointerId !== fireMousePointerId) return;
  stopTouchFire();
};
window.addEventListener('pointerup', endFireMouse);
window.addEventListener('pointercancel', endFireMouse);

// Wire Right FRAG / Tank Coax MG Button (Tap: Smart Lob • Drag: Aim Blast Ring • Tank: Hold Coax MG)
let fragTouchId: number | null = null;
let fragMousePointerId: number | null = null;
let fragIsCoax = false;
let fragAnchorX = 0;
let fragAnchorY = 0;
let fragDragging = false;
let fragNx = 0;
let fragNy = 0;

const resetFragUi = (cancelOnly: boolean) => {
  const wasCoax = fragIsCoax;
  const wasDragged = fragDragging;
  const nx = fragNx;
  const ny = fragNy;

  fragTouchId = null;
  fragMousePointerId = null;
  fragIsCoax = false;
  fragDragging = false;
  fragNx = 0;
  fragNy = 0;
  touchBtnFrag.classList.remove('pressed', 'aiming');
  touchBtnFrag.style.transform = '';

  if (wasCoax) {
    engine.setTouchCoax(false);
  } else if (cancelOnly) {
    engine.setTouchFragAim(false, false, 0, 0);
  } else {
    engine.releaseTouchFrag(wasDragged, nx, ny);
  }
};

onTankStateChanged = () => {
  resetFragUi(true);
};

const updateFragStickFromClient = (clientX: number, clientY: number) => {
  if (fragIsCoax) return;
  const dx = clientX - fragAnchorX;
  const dy = clientY - fragAnchorY;
  const dist = Math.hypot(dx, dy);
  const maxThrowDrag = 66;

  if (!fragDragging && dist >= 13) {
    fragDragging = true;
  }

  if (fragDragging) {
    const ratio = Math.min(1, Math.max(0.08, (dist - 10) / (maxThrowDrag - 10)));
    const ang = Math.atan2(dy, dx);
    fragNx = Math.cos(ang) * ratio;
    fragNy = Math.sin(ang) * ratio;
    const knobShift = Math.min(18, dist * 0.32);
    touchBtnFrag.style.transform = `translate3d(${(Math.cos(ang) * knobShift).toFixed(1)}px, ${(Math.sin(ang) * knobShift).toFixed(1)}px, 0)`;
    touchBtnFrag.classList.add('aiming');
    engine.setTouchFragAim(true, true, fragNx, fragNy);
  }
};

touchBtnFrag.addEventListener(
  'touchstart',
  (e) => {
    e.preventDefault();
    e.stopPropagation();
    document.body.classList.add('is-touch');
    if (fragTouchId !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    fragTouchId = t.identifier;
    fragAnchorX = t.clientX;
    fragAnchorY = t.clientY;
    fragDragging = false;
    fragNx = 0;
    fragNy = 0;
    touchBtnFrag.classList.add('pressed');
    if (isInTank) {
      fragIsCoax = true;
      engine.setTouchCoax(true);
    } else {
      fragIsCoax = false;
      engine.setTouchFragAim(true, false, 0, 0);
    }
  },
  { passive: false }
);

window.addEventListener(
  'touchmove',
  (e) => {
    if (fragTouchId === null || fragIsCoax) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === fragTouchId) {
        e.preventDefault();
        updateFragStickFromClient(t.clientX, t.clientY);
        break;
      }
    }
  },
  { passive: false }
);

window.addEventListener(
  'touchend',
  (e) => {
    if (fragTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === fragTouchId) {
        resetFragUi(false);
        break;
      }
    }
  },
  { passive: true }
);

window.addEventListener(
  'touchcancel',
  (e) => {
    if (fragTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === fragTouchId) {
        resetFragUi(true);
        break;
      }
    }
  },
  { passive: true }
);

touchBtnFrag.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' || fragMousePointerId !== null) return;
  e.preventDefault();
  e.stopPropagation();
  fragMousePointerId = e.pointerId;
  fragAnchorX = e.clientX;
  fragAnchorY = e.clientY;
  fragDragging = false;
  fragNx = 0;
  fragNy = 0;
  touchBtnFrag.classList.add('pressed');
  try {
    touchBtnFrag.setPointerCapture(e.pointerId);
  } catch {}
  if (isInTank) {
    fragIsCoax = true;
    engine.setTouchCoax(true);
  } else {
    fragIsCoax = false;
    engine.setTouchFragAim(true, false, 0, 0);
  }
});

touchBtnFrag.addEventListener('pointermove', (e) => {
  if (fragMousePointerId === null || e.pointerId !== fragMousePointerId || fragIsCoax) return;
  e.preventDefault();
  updateFragStickFromClient(e.clientX, e.clientY);
});

window.addEventListener('pointerup', (e) => {
  if (fragMousePointerId === null || e.pointerId !== fragMousePointerId) return;
  resetFragUi(false);
});
window.addEventListener('pointercancel', (e) => {
  if (fragMousePointerId === null || e.pointerId !== fragMousePointerId) return;
  resetFragUi(true);
});

let lastIsLandscape = window.innerWidth >= window.innerHeight;

const resetAllTouchUi = () => {
  moveStick.reset();
  stopBattlefieldAimTouch();
  stopTouchFire();
  resetFragUi(true);
  engine.resetTouchInputs();
};

window.addEventListener('orientationchange', () => {
  lastIsLandscape = window.innerWidth >= window.innerHeight;
  resetAllTouchUi();
});
window.addEventListener('resize', () => {
  const nowLandscape = window.innerWidth >= window.innerHeight;
  if (nowLandscape !== lastIsLandscape) {
    lastIsLandscape = nowLandscape;
    resetAllTouchUi();
  }
});
window.addEventListener('blur', resetAllTouchUi);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) resetAllTouchUi();
});

bindInstantTap(touchBtnPickupSwap, () => {
  engine.triggerWeaponSwap();
});
bindInstantTap(btnSwapSlot1, () => {
  engine.triggerWeaponSwap(1);
});
bindInstantTap(btnSwapSlot2, () => {
  engine.triggerWeaponSwap(2);
});
bindInstantTap(touchBtnSwap, () => engine.cycleWeapon(1));
bindInstantTap(touchBtnTank, () => engine.triggerTankToggle());
bindInstantTap(touchBtnRoll, () => engine.triggerDodge());

const applyControlMode = (mode: ControlMode) => {
  resetAllTouchUi();
  engine.setControlMode(mode);
};

btnTitleModeTouch.addEventListener('click', () => applyControlMode('touch_aim'));
btnTitleModeStick.addEventListener('click', () => applyControlMode('twin_stick'));
btnPauseModeTouch.addEventListener('click', () => applyControlMode('touch_aim'));
btnPauseModeStick.addEventListener('click', () => applyControlMode('twin_stick'));
btnToggleWeight.addEventListener('click', () => engine.cycleAimWeight());
btnToggleAssist.addEventListener('click', () => engine.toggleAimAssist());

btnOpenArmoryTitle.addEventListener('click', () => openArmory());
btnOpenArmoryGameover.addEventListener('click', () => openArmory());
btnCloseArmory.addEventListener('click', () => closeArmory());
btnClearLoadout.addEventListener('click', () => engine.clearLoadout());
btnDeployArmory.addEventListener('click', () => {
  closeArmory();
  resetAllTouchUi();
  engine.startNewGame();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isArmoryOpen) {
    e.preventDefault();
    closeArmory();
  }
});

mustGet<HTMLButtonElement>('btn-play').addEventListener('click', () => {
  closeArmory();
  resetAllTouchUi();
  engine.startNewGame();
});
mustGet<HTMLButtonElement>('btn-resume').addEventListener('click', () => {
  resetAllTouchUi();
  engine.togglePause();
});
mustGet<HTMLButtonElement>('btn-restart-pause').addEventListener('click', () => {
  resetAllTouchUi();
  engine.startNewGame();
});
mustGet<HTMLButtonElement>('btn-pause-title').addEventListener('click', () => {
  resetAllTouchUi();
  engine.returnToTitle();
});
mustGet<HTMLButtonElement>('btn-retry').addEventListener('click', () => {
  closeArmory();
  resetAllTouchUi();
  engine.startNewGame();
});
btnMute.addEventListener('click', () => engine.toggleMute());
btnPause.addEventListener('click', () => {
  resetAllTouchUi();
  engine.togglePause();
});

engine.startLoop();
