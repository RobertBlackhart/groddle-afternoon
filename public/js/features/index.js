/**
 * Feature registry (see js/feature-host.js). Add a feature by importing it
 * here and appending it to FEATURES; game.js never needs to change.
 * Order matters only for first-answer hooks (enterGate, query, ecologyOverride).
 */

import { questFlagsFeature } from './quest-flags-feature.js?v=17c6ef48';
import { hellFeature } from './hell-feature.js?v=6f5b4511';
import { resourceNodesFeature } from './resource-nodes-feature.js?v=708b4224';
import { questOffersFeature } from './quest-offers-feature.js?v=021cad9b';
import { meditationFeature } from './meditation-feature.js?v=13addc4e';
import { teleportationFeature } from './teleportation-feature.js?v=3328bed9';
import { racesFeature } from './races-feature.js?v=bb0c9086';
import { mayhemFeature } from './mayhem-feature.js?v=999ef3b9';
import { crownsFeature } from './crowns-feature.js?v=d8a42b8f';
import { patchesFeature } from './patches-feature.js?v=92511bb6';
import { foxesFeature } from './foxes-feature.js?v=5501f4ad';
import { heliKittiesFeature } from './heli-kitties-feature.js?v=6fe6c325';
import { homesFeature } from './homes-feature.js?v=168244e5';
import { rookAttackFeature } from './rook-attack-feature.js?v=98b1f4af';
import { streetFurnitureFeature } from './street-furniture-feature.js?v=d559568d';
import { doorsFeature } from './doors-feature.js?v=1a21f8a1';
import { locationEventsFeature } from './location-events-feature.js?v=587dd9af';
import { puzzlesFeature } from './puzzles-feature.js?v=8d3f0dbf';
import { puzzleScenesFeature } from './puzzle-scenes-feature.js?v=1917f930';
import { streetJobsFeature } from './street-jobs-feature.js?v=40e42ae3';
import { imaginationFeature } from './imagination-feature.js?v=1ce5bd9d';
import { supplyFeature } from './supply-feature.js?v=8f81463d';
import { giantIconsFeature } from './giant-icons-feature.js?v=f2903657';
import { rubeFeature } from './rube-feature.js?v=20c9c7a6';
import { unlearningFeature } from './unlearning-feature.js?v=b103e4b5';
import { dropsFeature } from './drops-feature.js?v=9144593f';
import { masterGardenFeature } from './master-garden-feature.js?v=204bd0bd';
import { animalHusbandryFeature } from './animal-husbandry-feature.js?v=c4ef4fcd';
import { questInstancesFeature } from './quest-instances-feature.js?v=082b56c0';
import { partySpacesFeature } from './party-spaces-feature.js?v=9b956ea8';
import { seasonsFeature } from './seasons-feature.js?v=6023ee9e';
import { cameraModeFeature } from './camera-mode-feature.js?v=023631a0';
import { newxpFeature } from './newxp-feature.js?v=823dd19d';
import { streetMinimapFeature } from './street-minimap-feature.js?v=4ee8b197';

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
import { smugglingFeature } from './smuggling-feature.js?v=dc22db43'; FEATURES.push(smugglingFeature);
import { homeTowerFeature } from './home-tower-feature.js?v=9be5e13b'; FEATURES.push(homeTowerFeature);
import { secretSpotsFeature } from './secret-spots-feature.js?v=916f2587'; FEATURES.push(secretSpotsFeature);
import { musicblocksFeature } from './musicblocks-feature.js?v=65f0fdd6'; FEATURES.push(musicblocksFeature);
import { shrineHintFeature } from './shrine-hint-feature.js?v=37d753aa'; FEATURES.push(shrineHintFeature);
import { towerRoomsFeature } from './tower-rooms-feature.js?v=16b766c9'; FEATURES.push(towerRoomsFeature);
import { midTowerFeature } from './mid-tower-feature.js?v=cc06648b'; FEATURES.push(midTowerFeature);
import { treeDeathFeature } from './tree-death-feature.js?v=ef1ef31d'; FEATURES.push(treeDeathFeature);
import { enchantedForestFeature } from './enchanted-forest-feature.js?v=60964ffa'; FEATURES.push(enchantedForestFeature);
import { jujuBanditsFeature } from './juju-bandits-feature.js?v=d6acb7a1'; FEATURES.push(jujuBanditsFeature);
import { craftybotFeature } from './craftybot-feature.js?v=84b0e643'; FEATURES.push(craftybotFeature);
import { moodDecayFeature } from './mood-decay-feature.js?v=64f45978'; FEATURES.push(moodDecayFeature);
import { animalMoodFeature } from './animal-mood-feature.js?v=de93738c'; FEATURES.push(animalMoodFeature);
import { butlerFeature } from './butler-feature.js?v=0e07187f'; FEATURES.push(butlerFeature);
import { mailCourierFeature } from './mail-courier-feature.js?v=1ac0a794'; FEATURES.push(mailCourierFeature);
import { pouchFeature } from './elemental-pouch-feature.js?v=237126f0'; FEATURES.push(pouchFeature);
import { bagsFeature } from './bags-feature.js?v=cd0dcc6a'; FEATURES.push(bagsFeature);
import { hiSignsFeature } from './hi-signs-feature.js?v=5120d00a'; FEATURES.push(hiSignsFeature);
import { gwendolynRoom23Feature } from './gwendolyn-room-23-feature.js?v=ca2ad884'; FEATURES.push(gwendolynRoom23Feature);
import { cubimalRaceFeature } from './cubimal-race-feature.js?v=f29d85c6'; FEATURES.push(cubimalRaceFeature);
import { symphoniousMaximusFeature } from './symphonious-maximus-feature.js?v=aeca69fc'; FEATURES.push(symphoniousMaximusFeature);
import { hiddenFloorsFeature } from './hidden-floors-feature.js?v=a3e1f338'; FEATURES.push(hiddenFloorsFeature);
// Glitch's Random Hole (items/random_hole.js): touch one and pop out of another on the same street.
import { randomHolesFeature } from './random-holes-feature.js?v=f84364d3'; FEATURES.push(randomHolesFeature);
import { physicsChangersFeature } from './physics-changers-feature.js?v=507743ff'; FEATURES.push(physicsChangersFeature);
import { vicarsPeakFeature } from './vicars-peak-feature.js?v=9d103e04'; FEATURES.push(vicarsPeakFeature);
import { thornfadLettersFeature } from './thornfad-letters-feature.js?v=ade017f6'; FEATURES.push(thornfadLettersFeature);
import { streetToysFeature } from './street-toys-feature.js?v=1803ee1a'; FEATURES.push(streetToysFeature);
import { koulatoJarsFeature } from './koulato-jars-feature.js?v=8492d6ad'; FEATURES.push(koulatoJarsFeature);
// #927: a street script's trade with the player (Unnu Slight's dragon eats 80 Broccoli for a Ruby).
import { streetRewardsFeature } from './street-rewards-feature.js?v=c03bcd44'; FEATURES.push(streetRewardsFeature);
import { rebuiltRoomsFeature } from './rebuilt-rooms-feature.js?v=9c27c828'; FEATURES.push(rebuiltRoomsFeature);
import { quarterFeature } from './quarter-feature.js?v=4c26a84e'; FEATURES.push(quarterFeature);
// #1536: Housing Style Showroom sandbox (inert outside ?showroom= practice copy; before treehouse-feature for treehouseHeld).
import { housingShowroomFeature } from './housing-showroom-feature.js?v=435de2b9'; FEATURES.push(housingShowroomFeature);
import { treehouseFeature } from './treehouse-feature.js?v=700d7c87'; FEATURES.push(treehouseFeature);
// Lane treehome1206: the Groddle Gazette, today's copy on one street, needed to buy a treehouse.
import { gazetteFeature } from './gazette-feature.js?v=0cba5c36'; FEATURES.push(gazetteFeature);
import { deadEndsFeature } from './dead-ends-feature.js?v=d3fbb2f3'; FEATURES.push(deadEndsFeature);
import { interrogationRoomFeature } from './interrogation-room-feature.js?v=5763923d'; FEATURES.push(interrogationRoomFeature);
import { birthdayPartyFeature } from './birthday-party-feature.js?v=01785fb6'; FEATURES.push(birthdayPartyFeature);
import { testerLabFeature } from './tester-lab-feature.js?v=c76f33ac'; FEATURES.push(testerLabFeature);
import { hostEventFeature } from './host-event-feature.js?v=7e4ecca8'; FEATURES.push(hostEventFeature);
import { finderFeature } from './finder-feature.js?v=c27b5b1e'; FEATURES.push(finderFeature);
import { towerFloorsFeature } from './tower-floors-feature.js?v=00e25332'; FEATURES.push(towerFloorsFeature);
import { subwayFeature } from './subway-feature.js?v=6af93405'; FEATURES.push(subwayFeature);
import { vendorNpcsFeature } from './vendor-npcs-feature.js?v=50ee3850'; FEATURES.push(vendorNpcsFeature);
import { powdersFeature } from './powders-feature.js?v=15b58a28'; FEATURES.push(powdersFeature);
import { itemVerbsFeature } from './item-verbs-feature.js?v=baf24564'; FEATURES.push(itemVerbsFeature);
import { artifactsFeature } from './artifacts-feature.js?v=ab5b3d83'; FEATURES.push(artifactsFeature);
import { doorDrinkFeature } from './door-drink-feature.js?v=76313398'; FEATURES.push(doorDrinkFeature);
import { buffTriggersFeature } from './buff-triggers-feature.js?v=984e6996'; FEATURES.push(buffTriggersFeature);
import { snoConesFeature } from './sno-cones-feature.js?v=6e0dd674'; FEATURES.push(snoConesFeature);
import { bureaucraticHallsFeature } from './bureaucratic-halls-feature.js?v=1a745910'; FEATURES.push(bureaucraticHallsFeature);
import { potionsFeature } from './potions-feature.js?v=980232f0'; FEATURES.push(potionsFeature);
import { purpleJourneyFeature } from './purple-journey-feature.js?v=09bd870a'; FEATURES.push(purpleJourneyFeature);
import { smallItemsFeature } from './small-items-feature.js?v=d58acd6f'; FEATURES.push(smallItemsFeature);
import { crabsFeature } from './crabs-feature.js?v=c9eb9326'; FEATURES.push(crabsFeature);
// G1245 (#661, ours): the Vine Radio on a home street, its Choose music sheet and its music.
import { radioFeature } from './vine-radio-feature.js?v=247e3419'; FEATURES.push(radioFeature);
import { fireDragonFeature } from './fire-dragon-feature.js?v=cb22170c'; FEATURES.push(fireDragonFeature);
import { hellBarFeature } from './hell-bar-feature.js?v=31556e11'; FEATURES.push(hellBarFeature);
import { machineRoomsFeature } from './machine-rooms-feature.js?v=42c90f0f'; FEATURES.push(machineRoomsFeature);
import { gardenGuanoFeature } from './garden-guano-feature.js?v=b8799f0d'; FEATURES.push(gardenGuanoFeature);
import { worldDropFeature } from './world-drop-feature.js?v=a43b2610'; FEATURES.push(worldDropFeature);
import { gardenNoticesFeature } from './garden-notices-feature.js?v=a67f69a3'; FEATURES.push(gardenNoticesFeature);
import { soloFeatsFeature } from './solo-feats-feature.js?v=588dd1e6'; FEATURES.push(soloFeatsFeature);
import { slashCommandsFeature } from './slash-commands-feature.js?v=3a10bf42'; FEATURES.push(slashCommandsFeature);
import { hellTicketsFeature } from './hell-tickets-feature.js?v=2ffae5bf'; FEATURES.push(hellTicketsFeature);
// Drinks on Naraka's high ledges (ours from footage, #965): a Spicy Grog in Panka Surazu, an Earthshaker in Mada Tamaha.
import { narakaDrinksFeature } from './naraka-drinks-feature.js?v=cbbe058e'; FEATURES.push(narakaDrinksFeature);
import { packTreeVerbsFeature } from './pack-tree-verbs-feature.js?v=6dab0cfa'; FEATURES.push(packTreeVerbsFeature);
import { packToolVerbsFeature } from './pack-tool-verbs-feature.js?v=aa970b13'; FEATURES.push(packToolVerbsFeature);
import { streetSpiritsFeature } from './street-spirits-feature.js?v=a81e7fa0'; FEATURES.push(streetSpiritsFeature);
import { mapRoutesFeature } from './map-routes-feature.js?v=d864a4e9'; FEATURES.push(mapRoutesFeature);
import { swfFeature } from './swf-feature.js?v=6f156350'; FEATURES.push(swfFeature);
import { machineArtFeature } from './machine-art-feature.js?v=25a11b4f'; FEATURES.push(machineArtFeature);
import { conversationsFeature } from './conversations-feature.js?v=182a1aad'; FEATURES.push(conversationsFeature);
import { quoinShardsFeature } from './quoin-shards-feature.js?v=ba5a8f5e'; FEATURES.push(quoinShardsFeature);
import { helpMineFeature } from './help-mine-feature.js?v=cba4d17f'; FEATURES.push(helpMineFeature);
import { familiarDialogFeature } from './familiar-dialog-feature.js?v=12472ae5'; FEATURES.push(familiarDialogFeature);
import { spiritLonelinessFeature } from './spirit-loneliness-feature.js?v=12abe145'; FEATURES.push(spiritLonelinessFeature);
import { funpickleFeature } from './funpickle-feature.js?v=c3b7db5f'; FEATURES.push(funpickleFeature);
import { qurazyFeature } from './qurazy-feature.js?v=8a543422'; FEATURES.push(qurazyFeature);
import { energyDecayFeature } from './energy-decay-feature.js?v=b5f0bfc6'; FEATURES.push(energyDecayFeature);
import { partyFeature } from './party-feature.js?v=de060cbb'; FEATURES.push(partyFeature);
import { sharedQuoinsFeature } from './shared-quoins-feature.js?v=ef378bee'; FEATURES.push(sharedQuoinsFeature);
import { tradeFeature } from './trade-feature.js?v=5bd4d956'; FEATURES.push(tradeFeature);
import { ledgerFeature } from './ledger-feature.js?v=5f759b04'; FEATURES.push(ledgerFeature);
import { vendorFinderFeature } from './vendor-finder-feature.js?v=afb9919d'; FEATURES.push(vendorFinderFeature);
import { buddiesFeature } from './buddies-feature.js?v=dec130ed'; FEATURES.push(buddiesFeature);
import { profilesFeature } from './profiles-feature.js?v=01d5be45'; FEATURES.push(profilesFeature);
import { neighboursMpFeature } from './neighbours-mp-feature.js?v=8aa3cc3c'; FEATURES.push(neighboursMpFeature);
import { questsMpFeature } from './quests-mp-feature.js?v=c04fc280'; FEATURES.push(questsMpFeature);
import { peatQuestMpFeature } from './peat-quest-mp-feature.js?v=dafe55f0'; FEATURES.push(peatQuestMpFeature);
import { groupsFeature } from './groups-feature.js?v=411299db'; FEATURES.push(groupsFeature);
import { giftsFeature } from './gifts-feature.js?v=e56ac99c'; FEATURES.push(giftsFeature);
import { auctionsFeature } from './auctions-feature.js?v=b9d9792a'; FEATURES.push(auctionsFeature);
import { playerMailFeature } from './player-mail-feature.js?v=04954771'; FEATURES.push(playerMailFeature);
import { followMpFeature } from './follow-mp-feature.js?v=3488bfc8'; FEATURES.push(followMpFeature);
import { summonMpFeature } from './summon-mp-feature.js?v=c995c4b7'; FEATURES.push(summonMpFeature);
import { greetersFeature } from './greeters-feature.js?v=a90a4a70'; FEATURES.push(greetersFeature);
import { hogHaulMpFeature } from './hog-haul-mp-feature.js?v=f2df84c8'; FEATURES.push(hogHaulMpFeature);
import { dropsMpFeature } from './drops-mp-feature.js?v=043a3c97'; FEATURES.push(dropsMpFeature);
import { gravesMpFeature } from './graves-mp-feature.js?v=aa0bad81'; FEATURES.push(gravesMpFeature);
import { doorKeysFeature } from './door-keys-feature.js?v=f098b77a'; FEATURES.push(doorKeysFeature);
import { spiceStacksFeature } from './spice-stacks-feature.js?v=a8f07cc9'; FEATURES.push(spiceStacksFeature);
import { boardsMpFeature } from './boards-mp-feature.js?v=283163af'; FEATURES.push(boardsMpFeature);
import { bugReportFeature } from './bug-report-feature.js?v=72bfb5cf'; FEATURES.push(bugReportFeature);
import { playerVerbsMpFeature } from './player-verbs-mp-feature.js?v=a1625eff'; FEATURES.push(playerVerbsMpFeature);
import { snapsFeature } from './snaps-feature.js?v=55a844e4'; FEATURES.push(snapsFeature);
import { homeStreetMpFeature } from './home-street-mp-feature.js?v=ac60e05a'; FEATURES.push(homeStreetMpFeature);
import { homePoolMpFeature } from './home-pool-mp-feature.js?v=eda3419c'; FEATURES.push(homePoolMpFeature);
import { yardVerbsMpFeature } from './yard-verbs-mp-feature.js?v=b8654068'; FEATURES.push(yardVerbsMpFeature);
import { homeMachinesFeature } from './home-machines-feature.js?v=86842827'; FEATURES.push(homeMachinesFeature);
import { homeStorageFeature } from './home-storage-feature.js?v=5404a3a8'; FEATURES.push(homeStorageFeature);
// Austin 2026-12-19 (Explainer dec-19-quests-for-finished-features call 3): the Magic Rock's Make It Yours quest.
import { makeItYoursFeature } from './make-it-yours-feature.js?v=5d0c6b41'; FEATURES.push(makeItYoursFeature);
// Austin 2026-12-19 (Explainer dec-19-quests-for-finished-features call 1): the Magic Rock's Finding Your Way quest.
import { findingYourWayFeature } from './finding-your-way-feature.js?v=1ac9d980'; FEATURES.push(findingYourWayFeature);
// Ours (ideas I353, I241): sit, lie down and nap on home furniture.
// Ours (I345): one search over the pack, its bags and everything kept at home.
import { itemFinderFeature } from './item-finder-feature.js?v=9cc22be1'; FEATURES.push(itemFinderFeature);
import { seatsFeature } from './seats-feature.js?v=4727e4de'; FEATURES.push(seatsFeature);
import { codeModeFeature } from './code-mode-feature.js?v=f56a935e'; FEATURES.push(codeModeFeature);
import { snapFrameFeature } from './snap-frame-feature.js?v=5c055f5e'; FEATURES.push(snapFrameFeature);
import { trophyInfoFeature } from './trophy-info-feature.js?v=f5f3cd97'; FEATURES.push(trophyInfoFeature);
import { homeLiveFeature } from './home-live-feature.js?v=8c853454'; FEATURES.push(homeLiveFeature);
import { findSellersFeature } from './find-sellers-feature.js?v=78ef823b'; FEATURES.push(findSellersFeature);
import { questVerbsFeature } from './quest-verbs-feature.js?v=e15439f5'; FEATURES.push(questVerbsFeature);
import { itemVerbsMoreFeature } from './item-verbs-more-feature.js?v=20cd2374'; FEATURES.push(itemVerbsMoreFeature);
import { yourLooksFeature } from './your-looks-feature.js?v=a820b246'; FEATURES.push(yourLooksFeature);
import { clothingSetsFeature } from './clothing-sets-feature.js?v=50503469'; FEATURES.push(clothingSetsFeature);
import { questPinsFeature } from './quest-pins-feature.js?v=0e07d9a1'; FEATURES.push(questPinsFeature);
// Settings that follow the character (Austin 2026-12-19): Settings' switches, Decorate's grid, list sorts.
import { syncedPrefsFeature } from '../synced-prefs.js?v=c66647fb'; FEATURES.push(syncedPrefsFeature);
import { zoneEffectsFeature } from './zone-effects-feature.js?v=9d0751b9'; FEATURES.push(zoneEffectsFeature);
import { updateReadyFeature } from './update-ready-feature.js?v=71c75ecb'; FEATURES.push(updateReadyFeature);
import { butlerImFeature } from './butler-im-feature.js?v=78eee0c9'; FEATURES.push(butlerImFeature);
import { playerImFeature } from './player-im-feature.js?v=8bcdfa09'; FEATURES.push(playerImFeature);
import { chatReactionsFeature } from './chat-reactions-feature.js?v=e80233f8'; FEATURES.push(chatReactionsFeature);
import { chatThreadsFeature } from './chat-threads-feature.js?v=1149b2b6'; FEATURES.push(chatThreadsFeature);
import { presenceMpFeature } from './presence-mp-feature.js?v=77496bc4'; FEATURES.push(presenceMpFeature);
import { communityMpFeature } from './community-mp-feature.js?v=fe408760'; FEATURES.push(communityMpFeature);
import { questPlateFeature } from './quest-plate-feature.js?v=8082b7d5'; FEATURES.push(questPlateFeature);
import { aggressiveHoeingFeature } from './aggressive-hoeing-feature.js?v=ff2e43e7'; FEATURES.push(aggressiveHoeingFeature);
import { partyScrapingFeature } from './party-scraping-feature.js?v=bbdb1463'; FEATURES.push(partyScrapingFeature);
import { gardenGnomeFeature } from './garden-gnome-feature.js?v=76a7a0ca'; FEATURES.push(gardenGnomeFeature);
// The staff pet cat (ours, Austin 2026-12-06): an administrator's Heli Kitty on their home street, online only.
import { petCatFeature } from './pet-cat-feature.js?v=071ed7a4'; FEATURES.push(petCatFeature);
import { collectionTrophiesFeature } from './collection-trophies-feature.js?v=eca117eb'; FEATURES.push(collectionTrophiesFeature);
import { recipeMemoryFeature } from './recipe-memory-feature.js?v=222f8a90'; FEATURES.push(recipeMemoryFeature);
import { compoundDiscoveryFeature } from './compound-discovery-feature.js?v=12754afc'; FEATURES.push(compoundDiscoveryFeature);
import { sharedGardensFeature } from './shared-gardens-feature.js?v=03e8bd9d'; FEATURES.push(sharedGardensFeature);
import { sharedPatchesFeature } from './shared-patches-feature.js?v=9a418761'; FEATURES.push(sharedPatchesFeature);
import { cubimalBattleFeature } from './cubimal-battle-feature.js?v=cd5ced6b'; FEATURES.push(cubimalBattleFeature);
import { chatPurgeFeature } from './chat-purge-feature.js?v=cb6c250d'; FEATURES.push(chatPurgeFeature);
import { streetFixesFeature } from './street-fixes-feature.js?v=af2e1219'; FEATURES.push(streetFixesFeature);
// Lane apttower (Austin 2026-12-12, ours): a restored apartment tower's street and lobby (its street project is street-jobs').
import { apartmentTowerRestoreFeature } from './apartment-tower-restore-feature.js?v=45b48730'; FEATURES.push(apartmentTowerRestoreFeature);
// Lane upkeep (js/upkeep.js): the running cleanup's dirt, laid after the tower look above has put the tower in place.
import { upkeepFeature } from './upkeep-feature.js?v=a4bcf4b0'; FEATURES.push(upkeepFeature);
import { skillBubblesFeature } from './skill-bubbles-feature.js?v=6284d8fd'; FEATURES.push(skillBubblesFeature);
// G947 (M3): crews on a home street (help mine, help dig); answers help-mine-feature's queries there.
import { homeCrewMpFeature } from './home-crew-mp-feature.js?v=3d8f7f57'; FEATURES.push(homeCrewMpFeature);
// TODAYCARD: the start card's Today panel and nudge for a returning player (asks solo-feats for startCardFeat).
import { startTodayFeature } from './start-today-feature.js?v=a036ee93'; FEATURES.push(startTodayFeature);
// G1312: a finished Group Hall's street, members only, entered from its lot (street-jobs-feature).
import { groupHallStreetFeature } from './group-hall-street-feature.js?v=9ed99fa6'; FEATURES.push(groupHallStreetFeature);
// Austin 2026-12-02: the hall work stays off for players until released (js/group-hall-lot.js HALL_FEATURES).
import { hallGatedFeature } from '../group-hall-lot.js?v=69600f67';
// Lane hallsocial1203: a group hall's room to decorate together, its cabinet, its members' shop, the open house and Go to my hall (ours).
import { groupHallSocialFeature } from './group-hall-social-feature.js?v=5bb7ce70'; FEATURES.push(hallGatedFeature(groupHallSocialFeature));
// Lane hallbooks1203 (ours): Books bound from notes, and a Group Hall's Bookcase and charter wall.
import { hallBooksFeature } from './hall-books-feature.js?v=3419e828'; FEATURES.push(hallGatedFeature(hallBooksFeature));
// Lane library408 (ours, I408): a Group Hall's Library: its Annex (or build stage) on the hall street and its reading room's bays.
import { hallLibraryFeature } from './hall-library-feature.js?v=54bb0ac8'; FEATURES.push(hallGatedFeature(hallLibraryFeature));
// Lane hallgoals (ours): a group hall's weekly Giant's Request board and its mystery seed (off unless the goals are on too).
import { hallGoalsFeature } from './hall-goals-feature.js?v=ed8fc3a8'; FEATURES.push(hallGatedFeature(hallGoalsFeature));
// Austin 2026-12-19 (Explainer dec-19-quests-for-finished-features call 2): the Magic Rock's Group Hall tour.
import { hallTourFeature } from './hall-tour-feature.js?v=db2209ec'; FEATURES.push(hallGatedFeature(hallTourFeature));
// Lane hallident (ours): a group's bank and vault, the hall's shared hopper, the crest and the ID card (stage 3, off by default).
import { hallExtrasFeature } from './hall-extras-feature.js?v=cc2594c2'; FEATURES.push(hallGatedFeature(hallExtrasFeature));
// Lane hallshrine (stage 2A, ours): a group hall's shrine to the Giant its members vote for, group favor and its perks.
import { groupHallShrineFeature } from './group-hall-shrine-feature.js?v=1905e5d0'; FEATURES.push(hallGatedFeature(groupHallShrineFeature));
// Community maps (phase A): a player's own map plays sealed (its own streets only), no quests, no Rook.
import { communityMapFeature } from './community-map-feature.js?v=6713dc8a'; FEATURES.push(communityMapFeature);
// G683: the Moving Box (ready: nothing packs one yet), shown and unpacked in your house.
import { movingBoxFeature } from './moving-box-feature.js?v=f170d611'; FEATURES.push(movingBoxFeature);
// Links to items and places in chat (Create Link for Chat: the pack card, the Map's street menu).
import { chatGameLinksFeature } from './chat-game-links-feature.js?v=c95290a0'; FEATURES.push(chatGameLinksFeature);
// Snap cards in chat (ours, Austin 2026-12-13): a click on one opens the Snap over the game (js/snap-links.js).
import { chatSnapsFeature } from './chat-snaps-feature.js?v=24a87818'; FEATURES.push(chatSnapsFeature);
// The Giant's Gut lets you out with a BURP (location.js 289-299).
import { gutBurpFeature } from './gut-burp-feature.js?v=b1c2944a'; FEATURES.push(gutBurpFeature);
// The New Day screen's look back at yesterday (inc_daily_history.js): the day's record, kept in the save.
import { dailyHistoryFeature } from './daily-history-feature.js?v=920b8881'; FEATURES.push(dailyHistoryFeature);
// Tend-verb bubbles (AIVManager.as): Feed, Pet, Water... over the animal or tree the mouse is on.
import { tendBubblesFeature } from './tend-bubbles-feature.js?v=59039381'; FEATURES.push(tendBubblesFeature);
// #854: Jump off the balcony of an apartment, onto its tower's street (ours).
import { balconyJumpFeature } from './balcony-jump-feature.js?v=d8feb2d8'; FEATURES.push(balconyJumpFeature);
// R64: Glitch's pickup rules for notes on a greeting street, the Cup of Water, the Faded Heart and the Conch.
import { groundRulesFeature } from './ground-rules-feature.js?v=e86688c6'; FEATURES.push(groundRulesFeature);
// #861: "You discover a useful new item!": the first of a class in the pack (items_added 602-629).
import { itemDiscoveryFeature } from './item-discovery-feature.js?v=69fd9577'; FEATURES.push(itemDiscoveryFeature);
// I378 (#1043): released animals on the Quarter's lot blocks, the same for everyone online (realtime server home_pets.go).
import { quarterPetsMpFeature } from './quarter-pets-mp-feature.js?v=59c35fbe'; FEATURES.push(quarterPetsMpFeature);
// #1257: Glitchmas Crackers pulled between players online, settled by the realtime server (cracker.go).
import { crackerMpFeature } from './cracker-mp-feature.js?v=8c227c11'; FEATURES.push(crackerMpFeature);
// The screen rooks of a Rook attack: rooks scratch and peck the screen, the damage heals (RookManager.as; asks rook-attack for rookScreenState).
import { rookScratchFeature } from './rook-scratch-feature.js?v=f3401c34'; FEATURES.push(rookScratchFeature);
import { chickenScareFeature } from './chicken-scare-feature.js?v=e34e2c00'; FEATURES.push(chickenScareFeature);
import { gameTeleporterFeature } from './game-teleporter-feature.js?v=6b33fba5'; FEATURES.push(gameTeleporterFeature);
import { levelUpMpFeature } from './level-up-mp-feature.js?v=22659e6d'; FEATURES.push(levelUpMpFeature);
// G982 Pot Luck Day, part A: the chicken costumes (after seasons-feature, whose seasonOn it asks).
import { potLuckFeature } from './pot-luck-feature.js?v=9262efb8'; FEATURES.push(potLuckFeature);
import { potLuckFeastFeature } from './pot-luck-feast-feature.js?v=769e8e7a'; FEATURES.push(potLuckFeastFeature);
// G1009 Thanksgiving Day's feast: eat-in-place piles of the week's table food (asks pot-luck-feast for its counts).
import { feastDayFeature } from './feast-day-feature.js?v=6e0f38d4'; FEATURES.push(feastDayFeature);
// G1375 Light the Glitchmas Tree: the town tree project on Groddle Forest Junction (runs through street-jobs' projectApi).
import { glitchmasTreeFeature } from './glitchmas-tree-feature.js?v=954ef1b7'; FEATURES.push(glitchmasTreeFeature);
// G1375 slice 2: the Glitchmas Tree keepsake in a home (Light up / Lights out, its lights over the night).
import { glitchmasKeepsakeFeature } from './glitchmas-keepsake-feature.js?v=60e6be38'; FEATURES.push(glitchmasKeepsakeFeature);
// #1173 (ours): Light the fire / Put out the fire on a Fireplace in your own home (js/home-fireplace.js).
import { fireplaceFeature } from './fireplace-feature.js?v=b3c42c2a'; FEATURES.push(fireplaceFeature);
import { calendarFeature } from './calendar-feature.js?v=51e10217'; FEATURES.push(calendarFeature);
// G1195 Happy New Ur: the countdown at the Groddle midnights of December 31, the show and the party street.
import { newUrFeature } from './new-ur-feature.js?v=691c8741'; FEATURES.push(newUrFeature);
import { newUrPartyFeature } from './new-ur-party-feature.js?v=1c29c0d9'; FEATURES.push(newUrPartyFeature);
// Meteor showers and lone shooting stars in the night sky (ours): started from the console, synced by the server.
import { meteorShowerFeature } from './meteor-shower-feature.js?v=2048f3f1'; FEATURES.push(meteorShowerFeature);
import { rooftopFeature } from './rooftop-feature.js?v=55e73c74'; FEATURES.push(rooftopFeature);
// SKY ORB (ours, Austin 2026-12-12): a sun and moon crossing the sky with the clock, for everyone (Settings turns it off).
import { skyOrbFeature } from './sky-orb-feature.js?v=8e7ce58a'; FEATURES.push(skyOrbFeature);
// #949: the Extremely Rare Items Vendor on Haqiq Cedony at night (ours): solo by the clock, online the server's word.
import { rareVendorFeature } from './rare-vendor-feature.js?v=98fa6305'; FEATURES.push(rareVendorFeature);
// Austin 2026-12-09: the rare vendor's counted rows (99 Imitation Grichmas Yetis): solo per save, online the world's.
import { rareStockFeature } from './rare-stock-feature.js?v=96d25807'; FEATURES.push(rareStockFeature);
// Lane climblab (ours): the climb lab's wall, rope and panel, only on the lab street (?climblab=).
import { climbLabFeature } from './climb-lab-feature.js?v=36fa3e4c'; FEATURES.push(climbLabFeature);
import { streetObjectsFeature } from './street-objects-feature.js?v=ddf85731'; FEATURES.push(streetObjectsFeature);
import { realtimeFeature } from './realtime-feature.js?v=01fc9122'; FEATURES.push(realtimeFeature);
import { accountBackupFeature } from './account-backup-feature.js?v=bff771aa'; FEATURES.push(accountBackupFeature);
