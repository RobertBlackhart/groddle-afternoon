/**
 * Feature registry (see js/feature-host.js). Add a feature by importing it
 * here and appending it to FEATURES; game.js never needs to change.
 * Order matters only for first-answer hooks (enterGate, query, ecologyOverride).
 */

import { questFlagsFeature } from './quest-flags-feature.js?v=17c6ef48';
import { hellFeature } from './hell-feature.js?v=af995d18';
import { resourceNodesFeature } from './resource-nodes-feature.js?v=6884f95e';
import { questOffersFeature } from './quest-offers-feature.js?v=ca0db6dd';
import { meditationFeature } from './meditation-feature.js?v=65b9fdc8';
import { teleportationFeature } from './teleportation-feature.js?v=93ba18e6';
import { racesFeature } from './races-feature.js?v=c4803f72';
import { mayhemFeature } from './mayhem-feature.js?v=562e4354';
import { crownsFeature } from './crowns-feature.js?v=c9a20d34';
import { patchesFeature } from './patches-feature.js?v=7421ed75';
import { foxesFeature } from './foxes-feature.js?v=4de3196c';
import { heliKittiesFeature } from './heli-kitties-feature.js?v=bc4e8761';
import { homesFeature } from './homes-feature.js?v=61874693';
import { rookAttackFeature } from './rook-attack-feature.js?v=19c856f4';
import { streetFurnitureFeature } from './street-furniture-feature.js?v=87acc984';
import { doorsFeature } from './doors-feature.js?v=ed97da31';
import { locationEventsFeature } from './location-events-feature.js?v=b19c0cda';
import { puzzlesFeature } from './puzzles-feature.js?v=7d931b84';
import { puzzleScenesFeature } from './puzzle-scenes-feature.js?v=34b894c5';
import { streetJobsFeature } from './street-jobs-feature.js?v=4f837e90';
import { imaginationFeature } from './imagination-feature.js?v=71579470';
import { supplyFeature } from './supply-feature.js?v=525e6f40';
import { giantIconsFeature } from './giant-icons-feature.js?v=79840291';
import { rubeFeature } from './rube-feature.js?v=c53aa15e';
import { unlearningFeature } from './unlearning-feature.js?v=1ca8c6a7';
import { dropsFeature } from './drops-feature.js?v=b91bf68d';
import { masterGardenFeature } from './master-garden-feature.js?v=717e4602';
import { animalHusbandryFeature } from './animal-husbandry-feature.js?v=767781e7';
import { questInstancesFeature } from './quest-instances-feature.js?v=08fe693d';
import { partySpacesFeature } from './party-spaces-feature.js?v=d6554f49';
import { seasonsFeature } from './seasons-feature.js?v=ec1a789e';
import { cameraModeFeature } from './camera-mode-feature.js?v=9b2b0313';
import { newxpFeature } from './newxp-feature.js?v=87095613';
import { streetMinimapFeature } from './street-minimap-feature.js?v=572b85fa';

export { questFlagsFeature };

export const FEATURES = [
  questFlagsFeature,
  hellFeature,
  resourceNodesFeature,
  questOffersFeature,
  meditationFeature,
  teleportationFeature,
  racesFeature,
  mayhemFeature,
  crownsFeature,
  patchesFeature,
  foxesFeature,
  heliKittiesFeature,
  homesFeature,
  rookAttackFeature,
  streetFurnitureFeature,
  doorsFeature,
  locationEventsFeature,
  puzzlesFeature,
  puzzleScenesFeature,
  streetJobsFeature,
  imaginationFeature,
  supplyFeature,
  giantIconsFeature,
  rubeFeature,
  unlearningFeature,
  dropsFeature,
  masterGardenFeature,
  animalHusbandryFeature,
  questInstancesFeature,
  partySpacesFeature,
  seasonsFeature,
  cameraModeFeature,
  newxpFeature,
  streetMinimapFeature,
];
import { smugglingFeature } from './smuggling-feature.js?v=5ba4c550'; FEATURES.push(smugglingFeature);
import { homeTowerFeature } from './home-tower-feature.js?v=fade23e3'; FEATURES.push(homeTowerFeature);
import { secretSpotsFeature } from './secret-spots-feature.js?v=627dc168'; FEATURES.push(secretSpotsFeature);
import { musicblocksFeature } from './musicblocks-feature.js?v=b966661c'; FEATURES.push(musicblocksFeature);
import { shrineHintFeature } from './shrine-hint-feature.js?v=4e257cbb'; FEATURES.push(shrineHintFeature);
import { towerRoomsFeature } from './tower-rooms-feature.js?v=0c2afbf1'; FEATURES.push(towerRoomsFeature);
import { midTowerFeature } from './mid-tower-feature.js?v=d95596cf'; FEATURES.push(midTowerFeature);
import { treeDeathFeature } from './tree-death-feature.js?v=331a6273'; FEATURES.push(treeDeathFeature);
import { enchantedForestFeature } from './enchanted-forest-feature.js?v=ae6f0b57'; FEATURES.push(enchantedForestFeature);
import { jujuBanditsFeature } from './juju-bandits-feature.js?v=de3f2309'; FEATURES.push(jujuBanditsFeature);
import { craftybotFeature } from './craftybot-feature.js?v=a20c8867'; FEATURES.push(craftybotFeature);
import { moodDecayFeature } from './mood-decay-feature.js?v=7ac9bf12'; FEATURES.push(moodDecayFeature);
import { animalMoodFeature } from './animal-mood-feature.js?v=893b7030'; FEATURES.push(animalMoodFeature);
import { butlerFeature } from './butler-feature.js?v=7b0c84c1'; FEATURES.push(butlerFeature);
import { mailCourierFeature } from './mail-courier-feature.js?v=fbf89aef'; FEATURES.push(mailCourierFeature);
import { pouchFeature } from './elemental-pouch-feature.js?v=6f599091'; FEATURES.push(pouchFeature);
import { bagsFeature } from './bags-feature.js?v=c5bea20c'; FEATURES.push(bagsFeature);
import { hiSignsFeature } from './hi-signs-feature.js?v=e6f7c379'; FEATURES.push(hiSignsFeature);
import { gwendolynRoom23Feature } from './gwendolyn-room-23-feature.js?v=9899b6b2'; FEATURES.push(gwendolynRoom23Feature);
import { cubimalRaceFeature } from './cubimal-race-feature.js?v=b76ad9b2'; FEATURES.push(cubimalRaceFeature);
import { symphoniousMaximusFeature } from './symphonious-maximus-feature.js?v=3690ff07'; FEATURES.push(symphoniousMaximusFeature);
import { hiddenFloorsFeature } from './hidden-floors-feature.js?v=ebb193f6'; FEATURES.push(hiddenFloorsFeature);
// Glitch's Random Hole (items/random_hole.js): touch one and pop out of another on the same street.
import { randomHolesFeature } from './random-holes-feature.js?v=fe4e6e63'; FEATURES.push(randomHolesFeature);
import { physicsChangersFeature } from './physics-changers-feature.js?v=a75e7203'; FEATURES.push(physicsChangersFeature);
import { vicarsPeakFeature } from './vicars-peak-feature.js?v=029a4889'; FEATURES.push(vicarsPeakFeature);
import { thornfadLettersFeature } from './thornfad-letters-feature.js?v=ecf8ed13'; FEATURES.push(thornfadLettersFeature);
import { streetToysFeature } from './street-toys-feature.js?v=8b026644'; FEATURES.push(streetToysFeature);
import { koulatoJarsFeature } from './koulato-jars-feature.js?v=33cc7bfd'; FEATURES.push(koulatoJarsFeature);
// #927: a street script's trade with the player (Unnu Slight's dragon eats 80 Broccoli for a Ruby).
import { streetRewardsFeature } from './street-rewards-feature.js?v=d2aaa573'; FEATURES.push(streetRewardsFeature);
import { rebuiltRoomsFeature } from './rebuilt-rooms-feature.js?v=895885ca'; FEATURES.push(rebuiltRoomsFeature);
import { quarterFeature } from './quarter-feature.js?v=950d3b5d'; FEATURES.push(quarterFeature);
// #1536: Housing Style Showroom sandbox (inert outside ?showroom= practice copy; before treehouse-feature for treehouseHeld).
import { housingShowroomFeature } from './housing-showroom-feature.js?v=4a5d8538'; FEATURES.push(housingShowroomFeature);
import { treehouseFeature } from './treehouse-feature.js?v=927f0d9d'; FEATURES.push(treehouseFeature);
// Lane treehome1206: the Groddle Gazette, today's copy on one street, needed to buy a treehouse.
import { gazetteFeature } from './gazette-feature.js?v=a5948a9c'; FEATURES.push(gazetteFeature);
import { deadEndsFeature } from './dead-ends-feature.js?v=eb07a439'; FEATURES.push(deadEndsFeature);
import { interrogationRoomFeature } from './interrogation-room-feature.js?v=541169dd'; FEATURES.push(interrogationRoomFeature);
import { birthdayPartyFeature } from './birthday-party-feature.js?v=d8aa472e'; FEATURES.push(birthdayPartyFeature);
// The Key Ring (I740, ours, a Testers' Lab opt-in): keys, papers and tickets in one window, off the pack.
import { keyRingFeature } from './key-ring-feature.js?v=7102286f'; FEATURES.push(keyRingFeature);
import { testerLabFeature } from './tester-lab-feature.js?v=8280c727'; FEATURES.push(testerLabFeature);
import { hostEventFeature } from './host-event-feature.js?v=172b898f'; FEATURES.push(hostEventFeature);
import { finderFeature } from './finder-feature.js?v=34d456bd'; FEATURES.push(finderFeature);
import { towerFloorsFeature } from './tower-floors-feature.js?v=9946d938'; FEATURES.push(towerFloorsFeature);
import { subwayFeature } from './subway-feature.js?v=f83e00fd'; FEATURES.push(subwayFeature);
import { vendorNpcsFeature } from './vendor-npcs-feature.js?v=31e10062'; FEATURES.push(vendorNpcsFeature);
import { powdersFeature } from './powders-feature.js?v=ca5bf567'; FEATURES.push(powdersFeature);
import { itemVerbsFeature } from './item-verbs-feature.js?v=73184ced'; FEATURES.push(itemVerbsFeature);
import { artifactsFeature } from './artifacts-feature.js?v=8fd886ae'; FEATURES.push(artifactsFeature);
import { doorDrinkFeature } from './door-drink-feature.js?v=7b5a36f9'; FEATURES.push(doorDrinkFeature);
import { buffTriggersFeature } from './buff-triggers-feature.js?v=874c8a02'; FEATURES.push(buffTriggersFeature);
import { snoConesFeature } from './sno-cones-feature.js?v=fb6b9df6'; FEATURES.push(snoConesFeature);
import { bureaucraticHallsFeature } from './bureaucratic-halls-feature.js?v=3a2618bf'; FEATURES.push(bureaucraticHallsFeature);
import { potionsFeature } from './potions-feature.js?v=28ede1e7'; FEATURES.push(potionsFeature);
import { purpleJourneyFeature } from './purple-journey-feature.js?v=805e271e'; FEATURES.push(purpleJourneyFeature);
import { smallItemsFeature } from './small-items-feature.js?v=33145343'; FEATURES.push(smallItemsFeature);
import { crabsFeature } from './crabs-feature.js?v=f8a49273'; FEATURES.push(crabsFeature);
// G1245 (#661, ours): the Vine Radio on a home street, its Choose music sheet and its music.
import { radioFeature } from './vine-radio-feature.js?v=523c0b6e'; FEATURES.push(radioFeature);
import { fireDragonFeature } from './fire-dragon-feature.js?v=cb672b64'; FEATURES.push(fireDragonFeature);
import { hellBarFeature } from './hell-bar-feature.js?v=cf35a0bf'; FEATURES.push(hellBarFeature);
import { machineRoomsFeature } from './machine-rooms-feature.js?v=9315fef4'; FEATURES.push(machineRoomsFeature);
import { gardenGuanoFeature } from './garden-guano-feature.js?v=abd14e36'; FEATURES.push(gardenGuanoFeature);
import { worldDropFeature } from './world-drop-feature.js?v=a4749408'; FEATURES.push(worldDropFeature);
import { gardenNoticesFeature } from './garden-notices-feature.js?v=63799af1'; FEATURES.push(gardenNoticesFeature);
import { soloFeatsFeature } from './solo-feats-feature.js?v=1c225907'; FEATURES.push(soloFeatsFeature);
import { slashCommandsFeature } from './slash-commands-feature.js?v=980aef46'; FEATURES.push(slashCommandsFeature);
import { hellTicketsFeature } from './hell-tickets-feature.js?v=3caf5573'; FEATURES.push(hellTicketsFeature);
// Drinks on Naraka's high ledges (ours from footage, #965): a Spicy Grog in Panka Surazu, an Earthshaker in Mada Tamaha.
import { narakaDrinksFeature } from './naraka-drinks-feature.js?v=0011a166'; FEATURES.push(narakaDrinksFeature);
import { packTreeVerbsFeature } from './pack-tree-verbs-feature.js?v=18d5dca4'; FEATURES.push(packTreeVerbsFeature);
import { packToolVerbsFeature } from './pack-tool-verbs-feature.js?v=c1e582d9'; FEATURES.push(packToolVerbsFeature);
import { streetSpiritsFeature } from './street-spirits-feature.js?v=18534173'; FEATURES.push(streetSpiritsFeature);
import { mapRoutesFeature } from './map-routes-feature.js?v=1d6dae89'; FEATURES.push(mapRoutesFeature);
import { swfFeature } from './swf-feature.js?v=f66b37da'; FEATURES.push(swfFeature);
import { machineArtFeature } from './machine-art-feature.js?v=7f27740e'; FEATURES.push(machineArtFeature);
import { conversationsFeature } from './conversations-feature.js?v=bc3e80b4'; FEATURES.push(conversationsFeature);
import { quoinShardsFeature } from './quoin-shards-feature.js?v=ba5a8f5e'; FEATURES.push(quoinShardsFeature);
import { helpMineFeature } from './help-mine-feature.js?v=5366eb94'; FEATURES.push(helpMineFeature);
import { familiarDialogFeature } from './familiar-dialog-feature.js?v=12472ae5'; FEATURES.push(familiarDialogFeature);
import { spiritLonelinessFeature } from './spirit-loneliness-feature.js?v=4b2f677d'; FEATURES.push(spiritLonelinessFeature);
import { funpickleFeature } from './funpickle-feature.js?v=83bdfb77'; FEATURES.push(funpickleFeature);
import { qurazyFeature } from './qurazy-feature.js?v=4a6f54f0'; FEATURES.push(qurazyFeature);
import { energyDecayFeature } from './energy-decay-feature.js?v=2f9727df'; FEATURES.push(energyDecayFeature);
import { partyFeature } from './party-feature.js?v=6a8556db'; FEATURES.push(partyFeature);
import { sharedQuoinsFeature } from './shared-quoins-feature.js?v=f78914e5'; FEATURES.push(sharedQuoinsFeature);
// #1710 (ours, idea I722): the Quoin Focus upgrade card: ignored kinds of quoin turn grey and stay on the street.
import { quoinFocusFeature } from './quoin-focus-feature.js?v=11219aab'; FEATURES.push(quoinFocusFeature);
import { tradeFeature } from './trade-feature.js?v=b5848ace'; FEATURES.push(tradeFeature);
import { ledgerFeature } from './ledger-feature.js?v=7a0d45a8'; FEATURES.push(ledgerFeature);
import { vendorFinderFeature } from './vendor-finder-feature.js?v=230bdbf1'; FEATURES.push(vendorFinderFeature);
import { buddiesFeature } from './buddies-feature.js?v=e539d69a'; FEATURES.push(buddiesFeature);
import { profilesFeature } from './profiles-feature.js?v=d66b0445'; FEATURES.push(profilesFeature);
import { neighboursMpFeature } from './neighbours-mp-feature.js?v=4b147882'; FEATURES.push(neighboursMpFeature);
import { questsMpFeature } from './quests-mp-feature.js?v=afbc8fc6'; FEATURES.push(questsMpFeature);
import { peatQuestMpFeature } from './peat-quest-mp-feature.js?v=46c854b9'; FEATURES.push(peatQuestMpFeature);
import { groupsFeature } from './groups-feature.js?v=c928f6d3'; FEATURES.push(groupsFeature);
import { giftsFeature } from './gifts-feature.js?v=567bfee5'; FEATURES.push(giftsFeature);
import { auctionsFeature } from './auctions-feature.js?v=d81a5f88'; FEATURES.push(auctionsFeature);
import { playerMailFeature } from './player-mail-feature.js?v=175ef195'; FEATURES.push(playerMailFeature);
import { followMpFeature } from './follow-mp-feature.js?v=f4cfc38e'; FEATURES.push(followMpFeature);
import { summonMpFeature } from './summon-mp-feature.js?v=1354e5f4'; FEATURES.push(summonMpFeature);
import { greetersFeature } from './greeters-feature.js?v=1d023e96'; FEATURES.push(greetersFeature);
import { hogHaulMpFeature } from './hog-haul-mp-feature.js?v=1ca9e22c'; FEATURES.push(hogHaulMpFeature);
import { dropsMpFeature } from './drops-mp-feature.js?v=3b60f631'; FEATURES.push(dropsMpFeature);
import { gravesMpFeature } from './graves-mp-feature.js?v=3d1d6030'; FEATURES.push(gravesMpFeature);
import { doorKeysFeature } from './door-keys-feature.js?v=43c4f668'; FEATURES.push(doorKeysFeature);
import { spiceStacksFeature } from './spice-stacks-feature.js?v=59e7782e'; FEATURES.push(spiceStacksFeature);
import { boardsMpFeature } from './boards-mp-feature.js?v=2b231052'; FEATURES.push(boardsMpFeature);
import { bugReportFeature } from './bug-report-feature.js?v=ebfa2078'; FEATURES.push(bugReportFeature);
import { playerVerbsMpFeature } from './player-verbs-mp-feature.js?v=89791871'; FEATURES.push(playerVerbsMpFeature);
import { snapsFeature } from './snaps-feature.js?v=0335475d'; FEATURES.push(snapsFeature);
import { homeStreetMpFeature } from './home-street-mp-feature.js?v=0d26ac78'; FEATURES.push(homeStreetMpFeature);
import { homePoolMpFeature } from './home-pool-mp-feature.js?v=eda3419c'; FEATURES.push(homePoolMpFeature);
import { yardVerbsMpFeature } from './yard-verbs-mp-feature.js?v=eb2fa4e1'; FEATURES.push(yardVerbsMpFeature);
import { homeMachinesFeature } from './home-machines-feature.js?v=3e887620'; FEATURES.push(homeMachinesFeature);
import { homeStorageFeature } from './home-storage-feature.js?v=9886114d'; FEATURES.push(homeStorageFeature);
// Austin 2026-12-19 (Explainer dec-19-quests-for-finished-features call 3): the Magic Rock's Make It Yours quest.
import { makeItYoursFeature } from './make-it-yours-feature.js?v=4999a5aa'; FEATURES.push(makeItYoursFeature);
// Austin 2026-12-19 (Explainer dec-19-quests-for-finished-features call 1): the Magic Rock's Finding Your Way quest.
import { findingYourWayFeature } from './finding-your-way-feature.js?v=6d64fe7c'; FEATURES.push(findingYourWayFeature);
// Ours (ideas I353, I241): sit, lie down and nap on home furniture.
// Ours (I345): one search over the pack, its bags and everything kept at home.
import { itemFinderFeature } from './item-finder-feature.js?v=5086b617'; FEATURES.push(itemFinderFeature);
import { seatsFeature } from './seats-feature.js?v=0473fd4e'; FEATURES.push(seatsFeature);
import { codeModeFeature } from './code-mode-feature.js?v=636cd43f'; FEATURES.push(codeModeFeature);
import { snapFrameFeature } from './snap-frame-feature.js?v=0dfbf590'; FEATURES.push(snapFrameFeature);
import { trophyInfoFeature } from './trophy-info-feature.js?v=5a6c8bea'; FEATURES.push(trophyInfoFeature);
import { homeLiveFeature } from './home-live-feature.js?v=7974d2a5'; FEATURES.push(homeLiveFeature);
import { findSellersFeature } from './find-sellers-feature.js?v=5b2dde5b'; FEATURES.push(findSellersFeature);
import { questVerbsFeature } from './quest-verbs-feature.js?v=c7191473'; FEATURES.push(questVerbsFeature);
import { itemVerbsMoreFeature } from './item-verbs-more-feature.js?v=6e67f4d3'; FEATURES.push(itemVerbsMoreFeature);
import { yourLooksFeature } from './your-looks-feature.js?v=5b8b1b54'; FEATURES.push(yourLooksFeature);
import { clothingSetsFeature } from './clothing-sets-feature.js?v=30ab483a'; FEATURES.push(clothingSetsFeature);
import { questPinsFeature } from './quest-pins-feature.js?v=0e07d9a1'; FEATURES.push(questPinsFeature);
// Settings that follow the character (Austin 2026-12-19): Settings' switches, Decorate's grid, list sorts.
import { syncedPrefsFeature } from '../synced-prefs.js?v=8a80caab'; FEATURES.push(syncedPrefsFeature);
// A community map's own items, badges, recipes and quests in the game's systems: before the features that ask them.
import { mapRealFeature } from './map-real-feature.js?v=a8571092'; FEATURES.push(mapRealFeature);
import { zoneEffectsFeature } from './zone-effects-feature.js?v=854e6e49'; FEATURES.push(zoneEffectsFeature);
import { mapCreaturesFeature } from './map-creatures-feature.js?v=59108eaf'; FEATURES.push(mapCreaturesFeature);
import { mapGadgetsFeature } from './map-gadgets-feature.js?v=8a71c523'; FEATURES.push(mapGadgetsFeature);
import { updateReadyFeature } from './update-ready-feature.js?v=71c75ecb'; FEATURES.push(updateReadyFeature);
import { butlerImFeature } from './butler-im-feature.js?v=6182f8ee'; FEATURES.push(butlerImFeature);
import { playerImFeature } from './player-im-feature.js?v=13774724'; FEATURES.push(playerImFeature);
import { chatReactionsFeature } from './chat-reactions-feature.js?v=e80233f8'; FEATURES.push(chatReactionsFeature);
import { chatThreadsFeature } from './chat-threads-feature.js?v=0f7a219e'; FEATURES.push(chatThreadsFeature);
import { presenceMpFeature } from './presence-mp-feature.js?v=808e823c'; FEATURES.push(presenceMpFeature);
import { communityMpFeature } from './community-mp-feature.js?v=4f3b94ab'; FEATURES.push(communityMpFeature);
import { questPlateFeature } from './quest-plate-feature.js?v=8082b7d5'; FEATURES.push(questPlateFeature);
import { aggressiveHoeingFeature } from './aggressive-hoeing-feature.js?v=6541ecad'; FEATURES.push(aggressiveHoeingFeature);
import { partyScrapingFeature } from './party-scraping-feature.js?v=de61b991'; FEATURES.push(partyScrapingFeature);
import { gardenGnomeFeature } from './garden-gnome-feature.js?v=adb7d7b8'; FEATURES.push(gardenGnomeFeature);
// The staff pet cat (ours, Austin 2026-12-06): an administrator's Heli Kitty on their home street, online only.
import { petCatFeature } from './pet-cat-feature.js?v=b6b897df'; FEATURES.push(petCatFeature);
import { collectionTrophiesFeature } from './collection-trophies-feature.js?v=59508917'; FEATURES.push(collectionTrophiesFeature);
import { recipeMemoryFeature } from './recipe-memory-feature.js?v=81fd62b8'; FEATURES.push(recipeMemoryFeature);
import { compoundDiscoveryFeature } from './compound-discovery-feature.js?v=e719ffa5'; FEATURES.push(compoundDiscoveryFeature);
import { sharedGardensFeature } from './shared-gardens-feature.js?v=dfa3e78f'; FEATURES.push(sharedGardensFeature);
import { sharedPatchesFeature } from './shared-patches-feature.js?v=3d159e71'; FEATURES.push(sharedPatchesFeature);
import { cubimalBattleFeature } from './cubimal-battle-feature.js?v=b8ecdb18'; FEATURES.push(cubimalBattleFeature);
import { chatPurgeFeature } from './chat-purge-feature.js?v=cb6c250d'; FEATURES.push(chatPurgeFeature);
import { streetFixesFeature } from './street-fixes-feature.js?v=f0acce22'; FEATURES.push(streetFixesFeature);
// Lane apttower (Austin 2026-12-12, ours): a restored apartment tower's street and lobby (its street project is street-jobs').
import { apartmentTowerRestoreFeature } from './apartment-tower-restore-feature.js?v=45b48730'; FEATURES.push(apartmentTowerRestoreFeature);
// Lane upkeep (js/upkeep.js): the running cleanup's dirt, laid after the tower look above has put the tower in place.
import { upkeepFeature } from './upkeep-feature.js?v=6f91b690'; FEATURES.push(upkeepFeature);
import { skillBubblesFeature } from './skill-bubbles-feature.js?v=17b5f335'; FEATURES.push(skillBubblesFeature);
// G947 (M3): crews on a home street (help mine, help dig); answers help-mine-feature's queries there.
import { homeCrewMpFeature } from './home-crew-mp-feature.js?v=ec7765e8'; FEATURES.push(homeCrewMpFeature);
// TODAYCARD: the start card's Today panel and nudge for a returning player (asks solo-feats for startCardFeat).
import { startTodayFeature } from './start-today-feature.js?v=42b0d19f'; FEATURES.push(startTodayFeature);
// G1312: a finished Group Hall's street, members only, entered from its lot (street-jobs-feature).
import { groupHallStreetFeature } from './group-hall-street-feature.js?v=d50cf838'; FEATURES.push(groupHallStreetFeature);
// Austin 2026-12-02: the hall work stays off for players until released (js/group-hall-lot.js HALL_FEATURES).
import { hallGatedFeature } from '../group-hall-lot.js?v=69600f67';
// Lane hallsocial1203: a group hall's room to decorate together, its cabinet, its members' shop, the open house and Go to my hall (ours).
import { groupHallSocialFeature } from './group-hall-social-feature.js?v=50c30d33'; FEATURES.push(hallGatedFeature(groupHallSocialFeature));
// Lane hallbooks1203 (ours): Books bound from notes, and a Group Hall's Bookcase and charter wall.
import { hallBooksFeature } from './hall-books-feature.js?v=d2aaa808'; FEATURES.push(hallGatedFeature(hallBooksFeature));
// Lane library408 (ours, I408): a Group Hall's Library: its Annex (or build stage) on the hall street and its reading room's bays.
import { hallLibraryFeature } from './hall-library-feature.js?v=2896240b'; FEATURES.push(hallGatedFeature(hallLibraryFeature));
// Lane hallgoals (ours): a group hall's weekly Giant's Request board and its mystery seed (off unless the goals are on too).
import { hallGoalsFeature } from './hall-goals-feature.js?v=7cc25ce3'; FEATURES.push(hallGatedFeature(hallGoalsFeature));
// Austin 2026-12-19 (Explainer dec-19-quests-for-finished-features call 2): the Magic Rock's Group Hall tour.
import { hallTourFeature } from './hall-tour-feature.js?v=a446ad78'; FEATURES.push(hallGatedFeature(hallTourFeature));
// Lane hallident (ours): a group's bank and vault, the hall's shared hopper, the crest and the ID card (stage 3, off by default).
import { hallExtrasFeature } from './hall-extras-feature.js?v=c51abbf4'; FEATURES.push(hallGatedFeature(hallExtrasFeature));
// Lane hallshrine (stage 2A, ours): a group hall's shrine to the Giant its members vote for, group favor and its perks.
import { groupHallShrineFeature } from './group-hall-shrine-feature.js?v=0373c62f'; FEATURES.push(hallGatedFeature(groupHallShrineFeature));
// Community maps (phase A): a player's own map plays sealed (its own streets only), no quests, no Rook.
import { communityMapFeature } from './community-map-feature.js?v=4b6f2d7d'; FEATURES.push(communityMapFeature);
// COMMUNITY MAPS: a map's entrance on a street of Ur, and the way out on the map (js/map-gates.js).
import { mapGateFeature } from './map-gate-feature.js?v=08234d2c'; FEATURES.push(mapGateFeature);
// G683: the Moving Box (ready: nothing packs one yet), shown and unpacked in your house.
import { movingBoxFeature } from './moving-box-feature.js?v=0474f7fd'; FEATURES.push(movingBoxFeature);
// Links to items and places in chat (Create Link for Chat: the pack card, the Map's street menu).
import { chatGameLinksFeature } from './chat-game-links-feature.js?v=786a4025'; FEATURES.push(chatGameLinksFeature);
// Snap cards in chat (ours, Austin 2026-12-13): a click on one opens the Snap over the game (js/snap-links.js).
import { chatSnapsFeature } from './chat-snaps-feature.js?v=24a87818'; FEATURES.push(chatSnapsFeature);
// The Giant's Gut lets you out with a BURP (location.js 289-299).
import { gutBurpFeature } from './gut-burp-feature.js?v=b1c2944a'; FEATURES.push(gutBurpFeature);
// The New Day screen's look back at yesterday (inc_daily_history.js): the day's record, kept in the save.
import { dailyHistoryFeature } from './daily-history-feature.js?v=920b8881'; FEATURES.push(dailyHistoryFeature);
// Tend-verb bubbles (AIVManager.as): Feed, Pet, Water... over the animal or tree the mouse is on.
import { tendBubblesFeature } from './tend-bubbles-feature.js?v=f822ffff'; FEATURES.push(tendBubblesFeature);
// #854: Jump off the balcony of an apartment, onto its tower's street (ours).
import { balconyJumpFeature } from './balcony-jump-feature.js?v=4faef87a'; FEATURES.push(balconyJumpFeature);
// R64: Glitch's pickup rules for notes on a greeting street, the Cup of Water, the Faded Heart and the Conch.
import { groundRulesFeature } from './ground-rules-feature.js?v=9e67b70b'; FEATURES.push(groundRulesFeature);
// #861: "You discover a useful new item!": the first of a class in the pack (items_added 602-629).
import { itemDiscoveryFeature } from './item-discovery-feature.js?v=d224aa68'; FEATURES.push(itemDiscoveryFeature);
// I378 (#1043): released animals on the Quarter's lot blocks, the same for everyone online (realtime server home_pets.go).
import { quarterPetsMpFeature } from './quarter-pets-mp-feature.js?v=df9de598'; FEATURES.push(quarterPetsMpFeature);
// #1257: Glitchmas Crackers pulled between players online, settled by the realtime server (cracker.go).
import { crackerMpFeature } from './cracker-mp-feature.js?v=547987c0'; FEATURES.push(crackerMpFeature);
// The screen rooks of a Rook attack: rooks scratch and peck the screen, the damage heals (RookManager.as; asks rook-attack for rookScreenState).
import { rookScratchFeature } from './rook-scratch-feature.js?v=cccf3f1a'; FEATURES.push(rookScratchFeature);
import { chickenScareFeature } from './chicken-scare-feature.js?v=6a324e91'; FEATURES.push(chickenScareFeature);
import { gameTeleporterFeature } from './game-teleporter-feature.js?v=186593ef'; FEATURES.push(gameTeleporterFeature);
import { levelUpMpFeature } from './level-up-mp-feature.js?v=22659e6d'; FEATURES.push(levelUpMpFeature);
// G982 Pot Luck Day, part A: the chicken costumes (after seasons-feature, whose seasonOn it asks).
import { potLuckFeature } from './pot-luck-feature.js?v=b8eba2c5'; FEATURES.push(potLuckFeature);
import { potLuckFeastFeature } from './pot-luck-feast-feature.js?v=fe7552e8'; FEATURES.push(potLuckFeastFeature);
// G1009 Thanksgiving Day's feast: eat-in-place piles of the week's table food (asks pot-luck-feast for its counts).
import { feastDayFeature } from './feast-day-feature.js?v=119ec386'; FEATURES.push(feastDayFeature);
// G1375 Light the Glitchmas Tree: the town tree project on Groddle Forest Junction (runs through street-jobs' projectApi).
import { glitchmasTreeFeature } from './glitchmas-tree-feature.js?v=2db2face'; FEATURES.push(glitchmasTreeFeature);
// G1375 slice 2: the Glitchmas Tree keepsake in a home (Light up / Lights out, its lights over the night).
import { glitchmasKeepsakeFeature } from './glitchmas-keepsake-feature.js?v=b3ef67c4'; FEATURES.push(glitchmasKeepsakeFeature);
// #1173 (ours): Light the fire / Put out the fire on a Fireplace in your own home (js/home-fireplace.js).
import { fireplaceFeature } from './fireplace-feature.js?v=08740458'; FEATURES.push(fireplaceFeature);
import { calendarFeature } from './calendar-feature.js?v=51e10217'; FEATURES.push(calendarFeature);
// G1195 Happy New Ur: the countdown at the Groddle midnights of December 31, the show and the party street.
import { newUrFeature } from './new-ur-feature.js?v=04b30799'; FEATURES.push(newUrFeature);
import { newUrPartyFeature } from './new-ur-party-feature.js?v=fff47b77'; FEATURES.push(newUrPartyFeature);
// Meteor showers and lone shooting stars in the night sky (ours): started from the console, synced by the server.
import { meteorShowerFeature } from './meteor-shower-feature.js?v=ad96a1bb'; FEATURES.push(meteorShowerFeature);
import { rooftopFeature } from './rooftop-feature.js?v=df44663b'; FEATURES.push(rooftopFeature);
// SKY ORB (ours, Austin 2026-12-12): a sun and moon crossing the sky with the clock, for everyone (Settings turns it off).
import { skyOrbFeature } from './sky-orb-feature.js?v=86ac3c67'; FEATURES.push(skyOrbFeature);
// #949: the Extremely Rare Items Vendor on Haqiq Cedony at night (ours): solo by the clock, online the server's word.
import { rareVendorFeature } from './rare-vendor-feature.js?v=ac6f321b'; FEATURES.push(rareVendorFeature);
// Austin 2026-12-09: the rare vendor's counted rows (99 Imitation Grichmas Yetis): solo per save, online the world's.
import { rareStockFeature } from './rare-stock-feature.js?v=96d25807'; FEATURES.push(rareStockFeature);
// Lane climblab (ours): the climb lab's wall, rope and panel, only on the lab street (?climblab=).
import { climbLabFeature } from './climb-lab-feature.js?v=a7185cae'; FEATURES.push(climbLabFeature);
import { streetObjectsFeature } from './street-objects-feature.js?v=c67a2eae'; FEATURES.push(streetObjectsFeature);
import { realtimeFeature } from './realtime-feature.js?v=69b40b56'; FEATURES.push(realtimeFeature);
import { accountBackupFeature } from './account-backup-feature.js?v=ff13fe73'; FEATURES.push(accountBackupFeature);
