/* Player Journey views. State and navigation belong to the game integration. */
(function(global) {
  'use strict';

  const TABS = ['goals', 'rewards', 'badges'];
  const UPDATE_MESSAGE = 'This Journey was saved by a newer version. Update the game to continue.';
  const ICONS = {
    star: 'M12 3l2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3L3 9.6l6.2-.9L12 3Z',
    diamond: 'M12 3 3 12l9 9 9-9-9-9Zm0 5v8m-4-4h8',
    crown: 'm3 7 4.5 4L12 5l4.5 6L21 7l-2 11H5L3 7Zm3 14h12',
    spade: 'M12 3C10 6 4 8.5 4 13a4 4 0 0 0 7 2.6L9 21h6l-2-5.4A4 4 0 0 0 20 13c0-4.5-6-7-8-10Z',
    book: 'M12 6v15M3 4c4-1 7 0 9 2 2-2 5-3 9-2v14c-4-1-7 0-9 3-2-3-5-4-9-3V4Z',
    target: 'M20 12a8 8 0 1 1-8-8m4 8a4 4 0 1 1-4-4m0 4L21 3m-5 0h5v5',
    cards: 'M4 7V3h13v3M7 7h13v14H7V7Zm6.5 4-3 3 3 3 3-3-3-3Z',
    route: 'M5 5h9a4 4 0 0 1 0 8h-4a4 4 0 0 0 0 8h9M5 2v6m-3-3h6m11 13 3 3-3 3',
    check: 'm5 12 4 4L19 6',
    lock: 'M6 10h12v11H6V10Zm3 0V6a3 3 0 0 1 6 0v4',
    arrow: 'M5 12h14m-5-5 5 5-5 5'
  };
  const ACTION_ICONS = {play:'spade', lessons:'book', strategy:'target', flashcards:'cards', workout:'route', maker:'diamond'};
  const number = value => typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  const string = value => typeof value === 'string' ? value : '';
  const array = value => Array.isArray(value) ? value : [];
  const format = value => number(value).toLocaleString();
  const color = (value, fallback) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
  const key = value => string(value).replace(/[^A-Za-z0-9_-]/g, '-');

  function create(options) {
    const opts = options || {};
    const root = opts.root;
    if (!root || !root.ownerDocument) throw new TypeError('Player Journey requires a root element.');
    const doc = root.ownerDocument;
    const home = opts.home || null;
    const maker = opts.maker || null;
    let current = {};
    let selectedTab = 'goals';
    let lastSignature = null;

    function el(tag, className, text) {
      const node = doc.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined) node.textContent = text;
      return node;
    }

    function icon(name, className) {
      const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '1.5');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      if (className) svg.setAttribute('class', className);
      const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', ICONS[name] || ICONS.diamond);
      svg.append(path);
      return svg;
    }

    function button(label, className) {
      const node = el('button', className, label);
      node.type = 'button';
      return node;
    }

    function progress(value, max, label, className) {
      const node = el('progress', className || 'journey-progress');
      node.max = Math.max(1, number(max));
      node.value = Math.min(node.max, number(value));
      node.setAttribute('aria-label', label);
      return node;
    }

    function date(value) {
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
      const stamp = new Date(value);
      if (!Number.isFinite(stamp.getTime())) return null;
      const node = el('time', '', stamp.toLocaleDateString(undefined, {month:'short', day:'numeric', year:'numeric'}));
      node.dateTime = stamp.toISOString();
      return node;
    }

    function notice(text) {
      const node = el('p', 'journey-notice', text);
      return node;
    }

    function appliedId() {
      return string(current.appliedReward || current.selectedReward);
    }

    function findReward(id) {
      return array(current.rewards).find(reward => string(reward.id) === id);
    }

    function rememberFocus(container) {
      const active = doc.activeElement;
      if (!container || !active || !container.contains(active)) return null;
      const goal = active.closest('[data-journey-goal]');
      return {token:active.getAttribute('data-journey-focus'), id:active.id,
        goal:goal && goal.getAttribute('data-journey-goal')};
    }

    function restoreFocus(container, saved) {
      if (!container || !saved) return;
      let target = saved.token && Array.from(container.querySelectorAll('[data-journey-focus]'))
        .find(node => node.getAttribute('data-journey-focus') === saved.token);
      if (!target && saved.id) target = Array.from(container.querySelectorAll('[id]')).find(node => node.id === saved.id);
      if ((!target || target.disabled) && saved.goal) target = Array.from(container.querySelectorAll('[data-journey-goal]'))
        .find(node => node.getAttribute('data-journey-goal') === saved.goal);
      if (target && !target.disabled && !target.closest('[hidden]')) target.focus({preventScroll:true});
    }

    root.classList.add('journey-root');
    const tablist = el('div', 'journey-tabs');
    tablist.setAttribute('role', 'tablist');
    tablist.setAttribute('aria-label', 'Player Journey');
    const scroll = el('div', 'journey-scroll');
    const hero = el('section', 'journey-hero');
    hero.setAttribute('aria-label', 'Journey progress');
    const panels = {};
    const tabs = {};
    const footer = el('div', 'journey-footer');
    const status = el('p', 'journey-status');
    status.id = 'journeyStatus';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.setAttribute('aria-atomic', 'true');
    const storage = el('p', 'journey-storage', 'Saved in this browser');
    footer.append(status, storage);
    for (const name of TABS) {
      const tab = button(name[0].toUpperCase() + name.slice(1), 'journey-tab');
      tab.id = 'journeyTab-' + name;
      tab.dataset.journeyTab = name;
      tab.dataset.journeyFocus = 'tab:' + name;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', 'journeyPanel-' + name);
      tablist.append(tab);
      tabs[name] = tab;
      const panel = el('section', 'journey-panel');
      panel.id = 'journeyPanel-' + name;
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      // A tabpanel remains reachable even when every reward button is locked.
      panel.tabIndex = 0;
      panels[name] = panel;
    }
    scroll.append(hero, ...TABS.map(name => panels[name]));
    root.replaceChildren(tablist, scroll, footer);

    let makerGrid = null;
    let makerSummary = null;
    let makerStatus = null;
    if (maker) {
      maker.classList.add('journey-maker');
      const heading = el('div', 'journey-section-heading');
      const title = el('h3', '', 'Earned designs');
      const titleIcon = icon('diamond');
      title.prepend(titleIcon);
      makerSummary = el('span', 'journey-section-count');
      heading.append(title, makerSummary);
      const detail = el('p', 'journey-section-detail', 'Curated looks unlocked through your Player Journey. Choose one to use at this table.');
      makerGrid = el('div', 'journey-reward-grid journey-maker-grid');
      makerStatus = el('p', 'journey-maker-status');
      makerStatus.setAttribute('role', 'status');
      makerStatus.setAttribute('aria-live', 'polite');
      makerStatus.setAttribute('aria-atomic', 'true');
      makerStatus.dataset.journeyMakerStatus = '';
      maker.replaceChildren(heading, detail, makerGrid, makerStatus);
    }

    function sectionHeading(title, count, detail) {
      const heading = el('div', 'journey-section-heading');
      heading.append(el('h3', '', title), el('span', 'journey-section-count', count));
      const fragment = doc.createDocumentFragment();
      fragment.append(heading, el('p', 'journey-section-detail', detail));
      return fragment;
    }

    function renderHero() {
      hero.replaceChildren();
      hero.classList.toggle('journey-unsupported', !!current.unsupported);
      if (current.unsupported) {
        hero.append(el('span', 'journey-eyebrow', 'Update needed'), notice(UPDATE_MESSAGE));
        return;
      }
      const rank = current.rank || {};
      const points = number(current.points);
      const goals = array(current.goals);
      const total = el('div', 'journey-total');
      const amount = el('strong', '', format(points));
      amount.dataset.journeyTotal = '';
      total.append(amount, el('span', '', 'Journey points'));
      const identity = el('div', 'journey-rank');
      const rankMark = el('span', 'journey-rank-mark');
      rankMark.append(icon(rank.nextAt === null ? 'crown' : 'diamond'));
      const rankCopy = el('div');
      rankCopy.append(el('span', 'journey-eyebrow', 'Rank ' + Math.max(1, number(rank.level))));
      const rankName = el('h3', '', string(rank.name) || 'Newcomer');
      rankName.dataset.journeyRank = '';
      rankCopy.append(rankName, el('p', 'journey-rank-detail', goals.filter(goal => goal.complete).length + ' of ' + goals.length + ' goals complete'));
      identity.append(rankMark, rankCopy);
      const top = el('div', 'journey-hero-top');
      top.append(identity, total);
      hero.append(top);
      const next = current.nextReward;
      const rewardProgress = el('div', 'journey-next');
      const line = el('div', 'journey-next-line');
      if (next) {
        const threshold = number(next.threshold);
        const remaining = Math.max(0, threshold - points);
        const label = el('span', '', 'Next design: ');
        label.append(el('strong', '', string(next.name)));
        line.append(label, el('span', '', format(remaining) + ' points to go'));
        rewardProgress.append(line, progress(points, threshold,
          format(points) + ' of ' + format(threshold) + ' Journey points to unlock ' + string(next.name)));
      } else {
        line.classList.add('journey-collection-complete');
        line.append(icon('check'), el('strong', '', 'Every design earned'), el('span', '', 'Your collection is complete.'));
        rewardProgress.append(line);
      }
      hero.append(rewardProgress);
      if (string(current.recent)) {
        const recent = el('p', 'journey-recent');
        recent.append(icon('star'), el('span', '', current.recent));
        hero.append(recent);
      }
    }

    function goalCard(goal) {
      const id = string(goal.id);
      const complete = !!goal.complete;
      const target = Math.max(1, number(goal.target));
      const value = Math.min(target, number(goal.progress));
      const card = el('article', 'journey-goal');
      card.dataset.journeyGoal = id;
      card.dataset.complete = String(complete);
      card.tabIndex = -1;
      const head = el('div', 'journey-goal-head');
      const marker = el('span', 'journey-goal-icon');
      marker.append(icon(complete ? 'check' : ACTION_ICONS[goal.action]));
      const title = el('h4', '', string(goal.title));
      title.id = 'journeyGoal-' + key(id);
      card.setAttribute('aria-labelledby', title.id);
      const points = el('span', 'journey-points', '+' + format(goal.points) + ' pts');
      points.setAttribute('aria-label', format(goal.points) + (complete ? ' points earned' : ' Journey points'));
      head.append(marker, title, points);
      const detail = el('p', 'journey-goal-detail', string(goal.detail));
      const meter = progress(value, target, string(goal.title) + ': ' + format(value) + ' of ' + format(target));
      meter.dataset.journeyProgress = id;
      const progressLabel = el('div', 'journey-goal-progress');
      progressLabel.append(el('span', '', complete ? 'Completed' : 'In progress'),
        el('span', '', format(value) + ' / ' + format(target)));
      card.append(head, detail, progressLabel, meter);
      const foot = el('div', 'journey-goal-foot');
      if (complete) {
        const earned = el('span', 'journey-earned');
        earned.append(icon('check'), el('span', '', format(goal.points) + ' points earned'));
        foot.append(earned);
        const earnedDate = date(goal.earnedAt);
        if (earnedDate) foot.append(earnedDate);
      } else {
        const action = button(string(goal.actionLabel) || 'Continue', 'journey-button journey-goal-action');
        action.dataset.journeyAction = string(goal.action);
        action.dataset.journeyGoalId = id;
        action.dataset.journeyFocus = 'goal:' + id;
        action.append(icon('arrow'));
        action.disabled = !!goal.actionDisabled;
        if (action.disabled && string(goal.actionReason)) action.title = goal.actionReason;
        foot.append(action);
      }
      card.append(foot);
      return card;
    }

    function renderGoals() {
      const panel = panels.goals;
      if (current.unsupported) {
        panel.replaceChildren(notice('Your saved Journey will be available after updating. Your existing badges are still here.'));
        return;
      }
      const goals = array(current.goals);
      const complete = goals.filter(goal => goal.complete);
      const incomplete = goals.filter(goal => !goal.complete);
      const grid = el('div', 'journey-goal-grid');
      for (const goal of [...incomplete, ...complete]) grid.append(goalCard(goal));
      panel.replaceChildren(sectionHeading('Find your next step', complete.length + ' / ' + goals.length,
        'Play, practice, explore, and make the table your own. Complete each goal once to earn points.'), grid);
    }

    function lookPreview(reward) {
      const look = reward.look || {};
      const preview = el('div', 'journey-look');
      preview.setAttribute('role', 'img');
      preview.setAttribute('aria-label', string(reward.name) + ' palette preview');
      preview.style.setProperty('--journey-felt', color(look.felt, '#244b3c'));
      preview.style.setProperty('--journey-rail', color(look.rail, '#3c342b'));
      preview.style.setProperty('--journey-trim', color(look.trim, '#d8bd80'));
      preview.style.setProperty('--journey-light', color(look.lightColor, '#e5c98b'));
      preview.dataset.texture = ['linen', 'hex', 'marble', 'diamond'].includes(look.texture) ? look.texture : 'linen';
      const rail = el('span', 'journey-look-rail');
      const field = el('span', 'journey-look-felt');
      field.append(icon(look.mark, 'journey-look-mark'));
      rail.append(field);
      const label = el('span', 'journey-look-label', 'Curated design');
      const palette = el('span', 'journey-look-palette');
      for (const denomination of [1, 5, 25, 100, 500, 1000]) {
        const swatch = el('i');
        swatch.style.backgroundColor = color(look.chipColors && look.chipColors[denomination], '#dfcfaa');
        palette.append(swatch);
      }
      const seal = el('span', 'journey-look-seal');
      seal.append(icon(reward.earned ? 'check' : 'lock'));
      preview.append(rail, label, palette, seal);
      return preview;
    }

    function rewardCard(reward, inMaker) {
      const id = string(reward.id);
      const name = string(reward.name);
      const earned = !!reward.earned && !current.unsupported;
      const applied = earned && appliedId() === id;
      const card = el('article', 'journey-reward');
      card.dataset[inMaker ? 'journeyMakerReward' : 'journeyReward'] = id;
      card.dataset.earned = String(earned);
      card.dataset.applied = String(applied);
      card.dataset.journeyFocus = (inMaker ? 'maker-card:' : 'reward-card:') + id;
      card.tabIndex = -1;
      const title = el('h4', '', name);
      title.id = (inMaker ? 'journeyMakerReward-' : 'journeyReward-') + key(id);
      card.setAttribute('aria-labelledby', title.id);
      const body = el('div', 'journey-reward-body');
      const meta = el('div', 'journey-reward-meta');
      meta.append(el('span', 'journey-threshold', format(reward.threshold) + ' points'));
      const state = el('span', earned ? 'journey-earned' : 'journey-locked');
      state.append(icon(earned ? 'check' : 'lock'), el('span', '', applied ? 'In use' : earned ? 'Earned' : 'Locked'));
      meta.append(state);
      body.append(meta, title, el('p', 'journey-reward-detail', string(reward.detail)));
      const action = button('', 'journey-button journey-reward-action');
      action.dataset[inMaker ? 'journeyApply' : 'journeyOpen'] = id;
      action.dataset.journeyFocus = (inMaker ? 'apply:' : 'open:') + id;
      action.disabled = !earned;
      if (inMaker) {
        action.textContent = earned ? 'Use ' + name : 'Unlocks at ' + format(reward.threshold) + ' points';
        action.setAttribute('aria-label', 'Use ' + name + (earned ? '' : '. Unlocks at ' + format(reward.threshold) + ' Journey points.'));
        action.setAttribute('aria-pressed', String(applied));
      } else {
        action.textContent = earned ? 'Open in Tables & Worlds' : 'Unlocks at ' + format(reward.threshold) + ' points';
        action.setAttribute('aria-label', earned ? 'Open ' + name + ' in Tables & Worlds' : name + '. Unlocks at ' + format(reward.threshold) + ' Journey points.');
      }
      if (earned) action.append(icon('arrow'));
      const remaining = Math.max(0, number(reward.threshold) - number(current.points));
      const caption = el('p', 'journey-reward-caption', earned ? (inMaker ? (applied ? 'This design is in use at your table.' : 'Ready to use at your table.') : 'Choose this look in Tables & Worlds.') : format(remaining) + ' more Journey points to unlock');
      body.append(action, caption);
      card.append(lookPreview(reward), body);
      return card;
    }

    function renderRewards() {
      const rewards = array(current.rewards);
      const earned = rewards.filter(reward => reward.earned).length;
      if (current.unsupported) {
        panels.rewards.replaceChildren(notice(UPDATE_MESSAGE));
        if (makerGrid) {
          makerSummary.textContent = 'Update needed';
          makerGrid.replaceChildren(notice(UPDATE_MESSAGE));
        }
        return;
      }
      const grid = el('div', 'journey-reward-grid');
      for (const reward of rewards) grid.append(rewardCard(reward, false));
      panels.rewards.replaceChildren(sectionHeading('A collection to make your own', earned + ' / ' + rewards.length + ' earned',
        'Earn new designs as you go. Your points unlock looks; your bankroll stays separate.'), grid);
      if (makerGrid) {
        makerSummary.textContent = earned + ' / ' + rewards.length + ' earned';
        makerGrid.replaceChildren(...rewards.map(reward => rewardCard(reward, true)));
      }
    }

    function renderBadges() {
      const badges = array(current.badges);
      const earned = badges.filter(badge => !!date(badge.earnedAt)).length;
      const grid = el('div', 'journey-badge-grid');
      for (const badge of badges) {
        const earnedDate = date(badge.earnedAt);
        const card = el('article', 'journey-badge');
        card.dataset.journeyBadge = string(badge.id);
        card.dataset.earned = String(!!earnedDate);
        const art = el('span', 'journey-badge-art');
        art.setAttribute('aria-hidden', 'true');
        const medallion = el('img');
        medallion.src = 'img/badge.webp';
        medallion.alt = '';
        medallion.loading = 'lazy';
        medallion.decoding = 'async';
        art.append(medallion, el('b', '', string(badge.glyph)));
        const copy = el('div', 'journey-badge-copy');
        copy.append(el('h4', '', string(badge.name)), el('p', '', string(badge.detail)));
        if (earnedDate) {
          const when = el('span', 'journey-badge-date', 'Earned ');
          when.append(earnedDate);
          copy.append(when);
        } else copy.append(el('span', 'journey-badge-locked', 'Not yet earned'));
        card.append(art, copy);
        grid.append(card);
      }
      panels.badges.replaceChildren(sectionHeading('Milestones worth keeping', earned + ' / ' + badges.length + ' earned',
        'Achievements from your time at the table and in Training.'), badges.length ? grid : notice('Your achievements will appear here.'));
    }

    function renderHome() {
      if (!home) return;
      home.classList.add('journey-home');
      home.type = 'button';
      const mark = el('span', 'journey-home-mark');
      mark.append(icon('diamond'));
      const copy = el('span', 'journey-home-copy');
      const title = el('span', 'journey-home-title');
      title.append(el('b', '', 'Player Journey'));
      if (current.unsupported) {
        copy.append(title, el('span', 'journey-home-detail', 'Update the game to continue your Journey'));
        home.setAttribute('aria-label', 'Player Journey. Update the game to continue.');
      } else {
        title.append(el('span', 'journey-home-points', format(current.points) + ' pts'));
        const rank = string(current.rank && current.rank.name) || 'Newcomer';
        const next = current.nextReward;
        const detail = next ? rank + ' · ' + format(Math.max(0, number(next.threshold) - number(current.points))) + ' points to ' + string(next.name) : rank + ' · Every design earned';
        copy.append(title, el('span', 'journey-home-detail', string(current.recent) || detail));
        if (next) copy.append(progress(current.points, next.threshold,
          format(current.points) + ' of ' + format(next.threshold) + ' Journey points to unlock ' + string(next.name), 'journey-progress journey-home-progress'));
        home.setAttribute('aria-label', 'Player Journey. ' + rank + '. ' + format(current.points) + ' points. ' + (string(current.recent) || (next ? format(Math.max(0, number(next.threshold) - number(current.points))) + ' points to ' + string(next.name) + '.' : 'Every design earned.')));
      }
      home.replaceChildren(mark, copy, icon('arrow', 'journey-home-arrow'));
    }

    function setTab(name) {
      if (!TABS.includes(name)) return false;
      const changed = selectedTab !== name;
      selectedTab = name;
      for (const tab of TABS) {
        const selected = tab === name;
        tabs[tab].setAttribute('aria-selected', String(selected));
        tabs[tab].tabIndex = selected ? 0 : -1;
        panels[tab].hidden = !selected;
      }
      if (changed) scroll.scrollTop = 0;
      return true;
    }

    function render(view) {
      const next = view && typeof view === 'object' ? view : {};
      const signature = JSON.stringify(next);
      current = next;
      // Saves can happen every round. An unchanged view keeps its DOM and focus.
      if (signature === lastSignature) return;
      const rootFocus = rememberFocus(root);
      const makerFocus = rememberFocus(maker);
      const scrollTop = scroll.scrollTop;
      const makerScroll = [];
      for (let ancestor = maker && maker.parentElement; ancestor; ancestor = ancestor.parentElement) {
        if (ancestor.scrollTop || ancestor.scrollLeft) makerScroll.push([ancestor, ancestor.scrollTop, ancestor.scrollLeft]);
      }
      renderHero();
      renderGoals();
      renderRewards();
      renderBadges();
      renderHome();
      setTab(selectedTab);
      restoreFocus(root, rootFocus);
      restoreFocus(maker, makerFocus);
      scroll.scrollTop = scrollTop;
      for (const [ancestor, top, left] of makerScroll) {
        ancestor.scrollTop = top;
        ancestor.scrollLeft = left;
      }
      lastSignature = signature;
    }

    function focusReward(id) {
      const rewardId = string(id);
      if (!findReward(rewardId) || current.unsupported) return false;
      const inMaker = maker && maker.getClientRects().length > 0;
      if (!inMaker) setTab('rewards');
      const container = inMaker ? makerGrid : panels.rewards;
      const attribute = inMaker ? 'data-journey-maker-reward' : 'data-journey-reward';
      const card = Array.from(container.querySelectorAll('[' + attribute + ']'))
        .find(node => node.getAttribute(attribute) === rewardId);
      if (!card) return false;
      const action = card.querySelector('button');
      const target = action && !action.disabled ? action : card;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'nearest', behavior:'auto'});
      return true;
    }

    function announce(text) {
      status.textContent = string(text);
      if (makerStatus) makerStatus.textContent = string(text);
    }

    root.addEventListener('click', event => {
      const target = event.target.closest('button');
      if (!target || !root.contains(target) || target.disabled) return;
      if (target.dataset.journeyTab) {
        setTab(target.dataset.journeyTab);
        return;
      }
      if (target.dataset.journeyGoalId) {
        const goal = array(current.goals).find(item => string(item.id) === target.dataset.journeyGoalId);
        if (!current.unsupported && goal && !goal.complete && !goal.actionDisabled && typeof opts.onGoal === 'function') {
          opts.onGoal(string(goal.action), string(goal.id));
        }
        return;
      }
      if (target.dataset.journeyOpen) {
        const reward = findReward(target.dataset.journeyOpen);
        if (!current.unsupported && reward && reward.earned && typeof opts.onReward === 'function') opts.onReward(string(reward.id));
      }
    });
    tablist.addEventListener('keydown', event => {
      const target = event.target.closest('[data-journey-tab]');
      if (!target || !tablist.contains(target)) return;
      let index = TABS.indexOf(target.dataset.journeyTab);
      if (event.key === 'ArrowRight') index = (index + 1) % TABS.length;
      else if (event.key === 'ArrowLeft') index = (index + TABS.length - 1) % TABS.length;
      else if (event.key === 'Home') index = 0;
      else if (event.key === 'End') index = TABS.length - 1;
      else return;
      event.preventDefault();
      setTab(TABS[index]);
      tabs[TABS[index]].focus({preventScroll:true});
    });
    if (maker) maker.addEventListener('click', event => {
      const target = event.target.closest('button[data-journey-apply]');
      if (!target || !maker.contains(target) || target.disabled || current.unsupported) return;
      const reward = findReward(target.dataset.journeyApply);
      if (reward && reward.earned && typeof opts.onApply === 'function') opts.onApply(string(reward.id));
    });

    setTab(selectedTab);
    return Object.freeze({render, setTab, focusReward, announce});
  }

  global.QC21JourneyUI = Object.freeze({create});
})(typeof window === 'object' ? window : globalThis);
