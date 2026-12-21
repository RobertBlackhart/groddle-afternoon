/**
 * Feature registry (see js/feature-host.js). Add a feature by importing it
 * here and appending it to FEATURES; game.js never needs to change.
 * Order matters only for first-answer hooks (enterGate, query, ecologyOverride).
 */

import { questFlagsFeature } from './quest-flags-feature.js?v=17c6ef48';
import { hellFeature } from './hell-feature.js?v=e6979e59';
import { resourceNodesFeature } from './resource-nodes-feature.js?v=b959db0b';
import { questOffersFeature } from './quest-offers-feature.js?v=6be85c9a';
import { meditationFeature } from './meditation-feature.js?v=2e9b22fa';
import { teleportationFeature } from './teleportation-feature.js?v=0487e69d';
import { racesFeature } from './races-feature.js?v=86399ca0';
import { mayhemFeature } from './mayhem-feature.js?v=d7b9d708';
import { crownsFeature } from './crowns-feature.js?v=3c647627';
import { patchesFeature } from './patches-feature.js?v=90bba4bc';
import { foxesFeature } from './foxes-feature.js?v=e52eda50';
import { heliKittiesFeature } from './heli-kitties-feature.js?v=6835d620';
import { homesFeature } from './homes-feature.js?v=4bf70a17';
import { rookAttackFeature } from './rook-attack-feature.js?v=c864036f';
import { streetFurnitureFeature } from './street-furniture-feature.js?v=46c82837';
import { doorsFeature } from './doors-feature.js?v=f7e2d6fc';
import { locationEventsFeature } from './location-events-feature.js?v=587dd9af';
import { puzzlesFeature } from './puzzles-feature.js?v=f7a84854';
import { puzzleScenesFeature } from './puzzle-scenes-feature.js?v=2f321cb8';
import { streetJobsFeature } from './street-jobs-feature.js?v=ed8053a3';
import { imaginationFeature } from './imagination-feature.js?v=98871b9c';
import { supplyFeature } from './supply-feature.js?v=7938c37a';
import { giantIconsFeature } from './giant-icons-feature.js?v=c75e01ef';
import { rubeFeature } from './rube-feature.js?v=d8500ac9';
import { unlearningFeature } from './unlearning-feature.js?v=5c64a52c';
import { dropsFeature } from './drops-feature.js?v=684ded86';
import { masterGardenFeature } from './master-garden-feature.js?v=5a48b973';
import { animalHusbandryFeature } from './animal-husbandry-feature.js?v=f5cdf9d2';
import { questInstancesFeature } from './quest-instances-feature.js?v=42d25069';
import { partySpacesFeature } from './party-spaces-feature.js?v=9578e9c1';
import { seasonsFeature } from './seasons-feature.js?v=3f8e9fc2';
import { cameraModeFeature } from './camera-mode-feature.js?v=43046cfc';
import { newxpFeature } from './newxp-feature.js?v=a11760c2';
import { streetMinimapFeature } from './street-minimap-feature.js?v=510b15cb';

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
import { smugglingFeature } from './smuggling-feature.js?v=a01646be'; FEATURES.push(smugglingFeature);
import { homeTowerFeature } from './home-tower-feature.js?v=2c7f3e3f'; FEATURES.push(homeTowerFeature);
import { secretSpotsFeature } from './secret-spots-feature.js?v=74aa548e'; FEATURES.push(secretSpotsFeature);
import { musicblocksFeature } from './musicblocks-feature.js?v=d251f852'; FEATURES.push(musicblocksFeature);
import { shrineHintFeature } from './shrine-hint-feature.js?v=a9dc18aa'; FEATURES.push(shrineHintFeature);
import { towerRoomsFeature } from './tower-rooms-feature.js?v=ea05bc16'; FEATURES.push(towerRoomsFeature);
import { midTowerFeature } from './mid-tower-feature.js?v=9fe55cd9'; FEATURES.push(midTowerFeature);
import { treeDeathFeature } from './tree-death-feature.js?v=45bfbd98'; FEATURES.push(treeDeathFeature);
import { enchantedForestFeature } from './enchanted-forest-feature.js?v=0a297b1a'; FEATURES.push(enchantedForestFeature);
import { jujuBanditsFeature } from './juju-bandits-feature.js?v=ea1df62f'; FEATURES.push(jujuBanditsFeature);
import { craftybotFeature } from './craftybot-feature.js?v=f4fed901'; FEATURES.push(craftybotFeature);
import { moodDecayFeature } from './mood-decay-feature.js?v=95d5956e'; FEATURES.push(moodDecayFeature);
import { animalMoodFeature } from './animal-mood-feature.js?v=1707a5fa'; FEATURES.push(animalMoodFeature);
import { butlerFeature } from './butler-feature.js?v=bf826634'; FEATURES.push(butlerFeature);
import { mailCourierFeature } from './mail-courier-feature.js?v=2e8bf613'; FEATURES.push(mailCourierFeature);
import { pouchFeature } from './elemental-pouch-feature.js?v=99927576'; FEATURES.push(pouchFeature);
import { bagsFeature } from './bags-feature.js?v=597dd0a5'; FEATURES.push(bagsFeature);
import { hiSignsFeature } from './hi-signs-feature.js?v=babac627'; FEATURES.push(hiSignsFeature);
import { gwendolynRoom23Feature } from './gwendolyn-room-23-feature.js?v=da27151b'; FEATURES.push(gwendolynRoom23Feature);
import { cubimalRaceFeature } from './cubimal-race-feature.js?v=24c3ebc5'; FEATURES.push(cubimalRaceFeature);
import { symphoniousMaximusFeature } from './symphonious-maximus-feature.js?v=aeca69fc'; FEATURES.push(symphoniousMaximusFeature);
import { hiddenFloorsFeature } from './hidden-floors-feature.js?v=9e8b4e67'; FEATURES.push(hiddenFloorsFeature);
// Glitch's Random Hole (items/random_hole.js): touch one and pop out of another on the same street.
import { randomHolesFeature } from './random-holes-feature.js?v=1b6975b8'; FEATURES.push(randomHolesFeature);
import { physicsChangersFeature } from './physics-changers-feature.js?v=507743ff'; FEATURES.push(physicsChangersFeature);
import { vicarsPeakFeature } from './vicars-peak-feature.js?v=6e32b3a3'; FEATURES.push(vicarsPeakFeature);
import { thornfadLettersFeature } from './thornfad-letters-feature.js?v=dd937e5b'; FEATURES.push(thornfadLettersFeature);
import { streetToysFeature } from './street-toys-feature.js?v=1803ee1a'; FEATURES.push(streetToysFeature);
import { koulatoJarsFeature } from './koulato-jars-feature.js?v=8492d6ad'; FEATURES.push(koulatoJarsFeature);
// #927: a street script's trade with the player (Unnu Slight's dragon eats 80 Broccoli for a Ruby).
import { streetRewardsFeature } from './street-rewards-feature.js?v=c03bcd44'; FEATURES.push(streetRewardsFeature);
import { rebuiltRoomsFeature } from './rebuilt-rooms-feature.js?v=677ac754'; FEATURES.push(rebuiltRoomsFeature);
import { quarterFeature } from './quarter-feature.js?v=de64b29c'; FEATURES.push(quarterFeature);
// #1536: Housing Style Showroom sandbox (inert outside ?showroom= practice copy; before treehouse-feature for treehouseHeld).
import { housingShowroomFeature } from './housing-showroom-feature.js?v=872e4534'; FEATURES.push(housingShowroomFeature);
import { treehouseFeature } from './treehouse-feature.js?v=43d63312'; FEATURES.push(treehouseFeature);
// Lane treehome1206: the Groddle Gazette, today's copy on one street, needed to buy a treehouse.
import { gazetteFeature } from './gazette-feature.js?v=c8d8c40d'; FEATURES.push(gazetteFeature);
import { deadEndsFeature } from './dead-ends-feature.js?v=af6e42b9'; FEATURES.push(deadEndsFeature);
import { interrogationRoomFeature } from './interrogation-room-feature.js?v=776fa40a'; FEATURES.push(interrogationRoomFeature);
import { birthdayPartyFeature } from './birthday-party-feature.js?v=ea990303'; FEATURES.push(birthdayPartyFeature);
import { testerLabFeature } from './tester-lab-feature.js?v=27ac0887'; FEATURES.push(testerLabFeature);
import { hostEventFeature } from './host-event-feature.js?v=0bbf2a47'; FEATURES.push(hostEventFeature);
import { finderFeature } from './finder-feature.js?v=90b10280'; FEATURES.push(finderFeature);
import { towerFloorsFeature } from './tower-floors-feature.js?v=bf793f26'; FEATURES.push(towerFloorsFeature);
import { subwayFeature } from './subway-feature.js?v=bf6816dd'; FEATURES.push(subwayFeature);
import { vendorNpcsFeature } from './vendor-npcs-feature.js?v=a2ceee8a'; FEATURES.push(vendorNpcsFeature);
import { powdersFeature } from './powders-feature.js?v=71481479'; FEATURES.push(powdersFeature);
import { itemVerbsFeature } from './item-verbs-feature.js?v=3648985b'; FEATURES.push(itemVerbsFeature);
import { artifactsFeature } from './artifacts-feature.js?v=14f2b180'; FEATURES.push(artifactsFeature);
import { doorDrinkFeature } from './door-drink-feature.js?v=e0e911fe'; FEATURES.push(doorDrinkFeature);
import { buffTriggersFeature } from './buff-triggers-feature.js?v=4d4fc3fd'; FEATURES.push(buffTriggersFeature);
import { snoConesFeature } from './sno-cones-feature.js?v=9d94069d'; FEATURES.push(snoConesFeature);
import { bureaucraticHallsFeature } from './bureaucratic-halls-feature.js?v=6f136102'; FEATURES.push(bureaucraticHallsFeature);
import { potionsFeature } from './potions-feature.js?v=9c8fa5e3'; FEATURES.push(potionsFeature);
import { purpleJourneyFeature } from './purple-journey-feature.js?v=17ca1d0a'; FEATURES.push(purpleJourneyFeature);
import { smallItemsFeature } from './small-items-feature.js?v=47ecc44b'; FEATURES.push(smallItemsFeature);
import { crabsFeature } from './crabs-feature.js?v=ce9bca54'; FEATURES.push(crabsFeature);
// G1245 (#661, ours): the Vine Radio on a home street, its Choose music sheet and its music.
import { radioFeature } from './vine-radio-feature.js?v=5d147c19'; FEATURES.push(radioFeature);
import { fireDragonFeature } from './fire-dragon-feature.js?v=275ea5a2'; FEATURES.push(fireDragonFeature);
import { hellBarFeature } from './hell-bar-feature.js?v=1937521f'; FEATURES.push(hellBarFeature);
import { machineRoomsFeature } from './machine-rooms-feature.js?v=4b0beccc'; FEATURES.push(machineRoomsFeature);
import { gardenGuanoFeature } from './garden-guano-feature.js?v=94700409'; FEATURES.push(gardenGuanoFeature);
import { worldDropFeature } from './world-drop-feature.js?v=5aef17bd'; FEATURES.push(worldDropFeature);
import { gardenNoticesFeature } from './garden-notices-feature.js?v=0f021478'; FEATURES.push(gardenNoticesFeature);
import { soloFeatsFeature } from './solo-feats-feature.js?v=d8a6d1f1'; FEATURES.push(soloFeatsFeature);
import { slashCommandsFeature } from './slash-commands-feature.js?v=f5b1a9a6'; FEATURES.push(slashCommandsFeature);
import { hellTicketsFeature } from './hell-tickets-feature.js?v=41d3a104'; FEATURES.push(hellTicketsFeature);
// Drinks on Naraka's high ledges (ours from footage, #965): a Spicy Grog in Panka Surazu, an Earthshaker in Mada Tamaha.
import { narakaDrinksFeature } from './naraka-drinks-feature.js?v=43d57789'; FEATURES.push(narakaDrinksFeature);
import { packTreeVerbsFeature } from './pack-tree-verbs-feature.js?v=e3969646'; FEATURES.push(packTreeVerbsFeature);
import { packToolVerbsFeature } from './pack-tool-verbs-feature.js?v=b44aac22'; FEATURES.push(packToolVerbsFeature);
import { streetSpiritsFeature } from './street-spirits-feature.js?v=396385f6'; FEATURES.push(streetSpiritsFeature);
import { mapRoutesFeature } from './map-routes-feature.js?v=66f22ac2'; FEATURES.push(mapRoutesFeature);
import { swfFeature } from './swf-feature.js?v=6f156350'; FEATURES.push(swfFeature);
import { machineArtFeature } from './machine-art-feature.js?v=75a77ae6'; FEATURES.push(machineArtFeature);
import { conversationsFeature } from './conversations-feature.js?v=5d758e54'; FEATURES.push(conversationsFeature);
import { quoinShardsFeature } from './quoin-shards-feature.js?v=ba5a8f5e'; FEATURES.push(quoinShardsFeature);
import { helpMineFeature } from './help-mine-feature.js?v=966a9bb9'; FEATURES.push(helpMineFeature);
import { familiarDialogFeature } from './familiar-dialog-feature.js?v=12472ae5'; FEATURES.push(familiarDialogFeature);
import { spiritLonelinessFeature } from './spirit-loneliness-feature.js?v=fa285557'; FEATURES.push(spiritLonelinessFeature);
import { funpickleFeature } from './funpickle-feature.js?v=d8ea139a'; FEATURES.push(funpickleFeature);
import { qurazyFeature } from './qurazy-feature.js?v=041b833e'; FEATURES.push(qurazyFeature);
import { energyDecayFeature } from './energy-decay-feature.js?v=9d64c32b'; FEATURES.push(energyDecayFeature);
import { partyFeature } from './party-feature.js?v=de060cbb'; FEATURES.push(partyFeature);
import { sharedQuoinsFeature } from './shared-quoins-feature.js?v=ef378bee'; FEATURES.push(sharedQuoinsFeature);
import { tradeFeature } from './trade-feature.js?v=29fc4577'; FEATURES.push(tradeFeature);
import { ledgerFeature } from './ledger-feature.js?v=4ccd4177'; FEATURES.push(ledgerFeature);
import { vendorFinderFeature } from './vendor-finder-feature.js?v=9ff639a3'; FEATURES.push(vendorFinderFeature);
import { buddiesFeature } from './buddies-feature.js?v=1e786f04'; FEATURES.push(buddiesFeature);
import { profilesFeature } from './profiles-feature.js?v=91fcc13c'; FEATURES.push(profilesFeature);
import { neighboursMpFeature } from './neighbours-mp-feature.js?v=70f65cfa'; FEATURES.push(neighboursMpFeature);
import { questsMpFeature } from './quests-mp-feature.js?v=f2d30db3'; FEATURES.push(questsMpFeature);
import { peatQuestMpFeature } from './peat-quest-mp-feature.js?v=01ad0cc3'; FEATURES.push(peatQuestMpFeature);
import { groupsFeature } from './groups-feature.js?v=bc3a6ecf'; FEATURES.push(groupsFeature);
import { giftsFeature } from './gifts-feature.js?v=3d9701e9'; FEATURES.push(giftsFeature);
import { auctionsFeature } from './auctions-feature.js?v=a688ccb1'; FEATURES.push(auctionsFeature);
import { playerMailFeature } from './player-mail-feature.js?v=6def8206'; FEATURES.push(playerMailFeature);
import { followMpFeature } from './follow-mp-feature.js?v=3488bfc8'; FEATURES.push(followMpFeature);
import { summonMpFeature } from './summon-mp-feature.js?v=f36617bc'; FEATURES.push(summonMpFeature);
import { greetersFeature } from './greeters-feature.js?v=aac27152'; FEATURES.push(greetersFeature);
import { hogHaulMpFeature } from './hog-haul-mp-feature.js?v=89907783'; FEATURES.push(hogHaulMpFeature);
import { dropsMpFeature } from './drops-mp-feature.js?v=eef5ef68'; FEATURES.push(dropsMpFeature);
import { gravesMpFeature } from './graves-mp-feature.js?v=de9f345b'; FEATURES.push(gravesMpFeature);
import { doorKeysFeature } from './door-keys-feature.js?v=f098b77a'; FEATURES.push(doorKeysFeature);
import { spiceStacksFeature } from './spice-stacks-feature.js?v=3dd38e8c'; FEATURES.push(spiceStacksFeature);
import { boardsMpFeature } from './boards-mp-feature.js?v=b9b47232'; FEATURES.push(boardsMpFeature);
import { bugReportFeature } from './bug-report-feature.js?v=5fc95483'; FEATURES.push(bugReportFeature);
import { playerVerbsMpFeature } from './player-verbs-mp-feature.js?v=4c48a7a0'; FEATURES.push(playerVerbsMpFeature);
import { snapsFeature } from './snaps-feature.js?v=67975e7c'; FEATURES.push(snapsFeature);
import { homeStreetMpFeature } from './home-street-mp-feature.js?v=cd1f753a'; FEATURES.push(homeStreetMpFeature);
import { homePoolMpFeature } from './home-pool-mp-feature.js?v=eda3419c'; FEATURES.push(homePoolMpFeature);
import { yardVerbsMpFeature } from './yard-verbs-mp-feature.js?v=8612da41'; FEATURES.push(yardVerbsMpFeature);
import { homeMachinesFeature } from './home-machines-feature.js?v=1b6722d8'; FEATURES.push(homeMachinesFeature);
import { homeStorageFeature } from './home-storage-feature.js?v=416aa334'; FEATURES.push(homeStorageFeature);
// Austin 2026-12-19 (Explainer dec-19-quests-for-finished-features call 3): the Magic Rock's Make It Yours quest.
import { makeItYoursFeature } from './make-it-yours-feature.js?v=53710033'; FEATURES.push(makeItYoursFeature);
// Austin 2026-12-19 (Explainer dec-19-quests-for-finished-features call 1): the Magic Rock's Finding Your Way quest.
import { findingYourWayFeature } from './finding-your-way-feature.js?v=d907e3af'; FEATURES.push(findingYourWayFeature);
// Ours (ideas I353, I241): sit, lie down and nap on home furniture.
// Ours (I345): one search over the pack, its bags and everything kept at home.
import { itemFinderFeature } from './item-finder-feature.js?v=9cc22be1'; FEATURES.push(itemFinderFeature);
import { seatsFeature } from './seats-feature.js?v=c9388d1f'; FEATURES.push(seatsFeature);
import { codeModeFeature } from './code-mode-feature.js?v=5b15fb00'; FEATURES.push(codeModeFeature);
import { snapFrameFeature } from './snap-frame-feature.js?v=57ff2689'; FEATURES.push(snapFrameFeature);
import { trophyInfoFeature } from './trophy-info-feature.js?v=e823afdf'; FEATURES.push(trophyInfoFeature);
import { homeLiveFeature } from './home-live-feature.js?v=bc927804'; FEATURES.push(homeLiveFeature);
import { findSellersFeature } from './find-sellers-feature.js?v=74f64ff3'; FEATURES.push(findSellersFeature);
import { questVerbsFeature } from './quest-verbs-feature.js?v=e15439f5'; FEATURES.push(questVerbsFeature);
import { itemVerbsMoreFeature } from './item-verbs-more-feature.js?v=8ad32082'; FEATURES.push(itemVerbsMoreFeature);
import { yourLooksFeature } from './your-looks-feature.js?v=e3e8628c'; FEATURES.push(yourLooksFeature);
import { clothingSetsFeature } from './clothing-sets-feature.js?v=36a6d24e'; FEATURES.push(clothingSetsFeature);
import { questPinsFeature } from './quest-pins-feature.js?v=0e07d9a1'; FEATURES.push(questPinsFeature);
// Settings that follow the character (Austin 2026-12-19): Settings' switches, Decorate's grid, list sorts.
import { syncedPrefsFeature } from '../synced-prefs.js?v=c66647fb'; FEATURES.push(syncedPrefsFeature);
import { zoneEffectsFeature } from './zone-effects-feature.js?v=9d0751b9'; FEATURES.push(zoneEffectsFeature);
import { updateReadyFeature } from './update-ready-feature.js?v=3e17fc80'; FEATURES.push(updateReadyFeature);
import { butlerImFeature } from './butler-im-feature.js?v=63a889ba'; FEATURES.push(butlerImFeature);
import { playerImFeature } from './player-im-feature.js?v=3629af3a'; FEATURES.push(playerImFeature);
import { chatReactionsFeature } from './chat-reactions-feature.js?v=e80233f8'; FEATURES.push(chatReactionsFeature);
import { chatThreadsFeature } from './chat-threads-feature.js?v=b607ed44'; FEATURES.push(chatThreadsFeature);
import { presenceMpFeature } from './presence-mp-feature.js?v=21272297'; FEATURES.push(presenceMpFeature);
import { communityMpFeature } from './community-mp-feature.js?v=7ee296c6'; FEATURES.push(communityMpFeature);
import { questPlateFeature } from './quest-plate-feature.js?v=8082b7d5'; FEATURES.push(questPlateFeature);
import { aggressiveHoeingFeature } from './aggressive-hoeing-feature.js?v=b4248813'; FEATURES.push(aggressiveHoeingFeature);
import { partyScrapingFeature } from './party-scraping-feature.js?v=3e3d2e21'; FEATURES.push(partyScrapingFeature);
import { gardenGnomeFeature } from './garden-gnome-feature.js?v=df746d42'; FEATURES.push(gardenGnomeFeature);
// The staff pet cat (ours, Austin 2026-12-06): an administrator's Heli Kitty on their home street, online only.
import { petCatFeature } from './pet-cat-feature.js?v=4fffeca6'; FEATURES.push(petCatFeature);
import { collectionTrophiesFeature } from './collection-trophies-feature.js?v=1eab4d3c'; FEATURES.push(collectionTrophiesFeature);
import { recipeMemoryFeature } from './recipe-memory-feature.js?v=df05694f'; FEATURES.push(recipeMemoryFeature);
import { compoundDiscoveryFeature } from './compound-discovery-feature.js?v=770b272b'; FEATURES.push(compoundDiscoveryFeature);
import { sharedGardensFeature } from './shared-gardens-feature.js?v=b8344b11'; FEATURES.push(sharedGardensFeature);
import { sharedPatchesFeature } from './shared-patches-feature.js?v=f94bae4c'; FEATURES.push(sharedPatchesFeature);
import { cubimalBattleFeature } from './cubimal-battle-feature.js?v=4290545d'; FEATURES.push(cubimalBattleFeature);
import { chatPurgeFeature } from './chat-purge-feature.js?v=cb6c250d'; FEATURES.push(chatPurgeFeature);
import { streetFixesFeature } from './street-fixes-feature.js?v=af2e1219'; FEATURES.push(streetFixesFeature);
// Lane apttower (Austin 2026-12-12, ours): a restored apartment tower's street and lobby (its street project is street-jobs').
import { apartmentTowerRestoreFeature } from './apartment-tower-restore-feature.js?v=45b48730'; FEATURES.push(apartmentTowerRestoreFeature);
// Lane upkeep (js/upkeep.js): the running cleanup's dirt, laid after the tower look above has put the tower in place.
import { upkeepFeature } from './upkeep-feature.js?v=3260510b'; FEATURES.push(upkeepFeature);
import { skillBubblesFeature } from './skill-bubbles-feature.js?v=72ba9696'; FEATURES.push(skillBubblesFeature);
// G947 (M3): crews on a home street (help mine, help dig); answers help-mine-feature's queries there.
import { homeCrewMpFeature } from './home-crew-mp-feature.js?v=caf966f9'; FEATURES.push(homeCrewMpFeature);
// TODAYCARD: the start card's Today panel and nudge for a returning player (asks solo-feats for startCardFeat).
import { startTodayFeature } from './start-today-feature.js?v=c5f53fea'; FEATURES.push(startTodayFeature);
// G1312: a finished Group Hall's street, members only, entered from its lot (street-jobs-feature).
import { groupHallStreetFeature } from './group-hall-street-feature.js?v=31d675f9'; FEATURES.push(groupHallStreetFeature);
// Austin 2026-12-02: the hall work stays off for players until released (js/group-hall-lot.js HALL_FEATURES).
import { hallGatedFeature } from '../group-hall-lot.js?v=69600f67';
// Lane hallsocial1203: a group hall's room to decorate together, its cabinet, its members' shop, the open house and Go to my hall (ours).
import { groupHallSocialFeature } from './group-hall-social-feature.js?v=31e330f6'; FEATURES.push(hallGatedFeature(groupHallSocialFeature));
// Lane hallbooks1203 (ours): Books bound from notes, and a Group Hall's Bookcase and charter wall.
import { hallBooksFeature } from './hall-books-feature.js?v=b930066a'; FEATURES.push(hallGatedFeature(hallBooksFeature));
// Lane library408 (ours, I408): a Group Hall's Library: its Annex (or build stage) on the hall street and its reading room's bays.
import { hallLibraryFeature } from './hall-library-feature.js?v=06dc7105'; FEATURES.push(hallGatedFeature(hallLibraryFeature));
// Lane hallgoals (ours): a group hall's weekly Giant's Request board and its mystery seed (off unless the goals are on too).
import { hallGoalsFeature } from './hall-goals-feature.js?v=5438a19a'; FEATURES.push(hallGatedFeature(hallGoalsFeature));
// Austin 2026-12-19 (Explainer dec-19-quests-for-finished-features call 2): the Magic Rock's Group Hall tour.
import { hallTourFeature } from './hall-tour-feature.js?v=2b7325dc'; FEATURES.push(hallGatedFeature(hallTourFeature));
// Lane hallident (ours): a group's bank and vault, the hall's shared hopper, the crest and the ID card (stage 3, off by default).
import { hallExtrasFeature } from './hall-extras-feature.js?v=32a22807'; FEATURES.push(hallGatedFeature(hallExtrasFeature));
// Lane hallshrine (stage 2A, ours): a group hall's shrine to the Giant its members vote for, group favor and its perks.
import { groupHallShrineFeature } from './group-hall-shrine-feature.js?v=d630a508'; FEATURES.push(hallGatedFeature(groupHallShrineFeature));
// Community maps (phase A): a player's own map plays sealed (its own streets only), no quests, no Rook.
import { communityMapFeature } from './community-map-feature.js?v=6713dc8a'; FEATURES.push(communityMapFeature);
// G683: the Moving Box (ready: nothing packs one yet), shown and unpacked in your house.
import { movingBoxFeature } from './moving-box-feature.js?v=45a747b6'; FEATURES.push(movingBoxFeature);
// Links to items and places in chat (Create Link for Chat: the pack card, the Map's street menu).
import { chatGameLinksFeature } from './chat-game-links-feature.js?v=c95290a0'; FEATURES.push(chatGameLinksFeature);
// Snap cards in chat (ours, Austin 2026-12-13): a click on one opens the Snap over the game (js/snap-links.js).
import { chatSnapsFeature } from './chat-snaps-feature.js?v=24a87818'; FEATURES.push(chatSnapsFeature);
// The Giant's Gut lets you out with a BURP (location.js 289-299).
import { gutBurpFeature } from './gut-burp-feature.js?v=b1c2944a'; FEATURES.push(gutBurpFeature);
// The New Day screen's look back at yesterday (inc_daily_history.js): the day's record, kept in the save.
import { dailyHistoryFeature } from './daily-history-feature.js?v=0d583ca6'; FEATURES.push(dailyHistoryFeature);
// Tend-verb bubbles (AIVManager.as): Feed, Pet, Water... over the animal or tree the mouse is on.
import { tendBubblesFeature } from './tend-bubbles-feature.js?v=2a31c65c'; FEATURES.push(tendBubblesFeature);
// #854: Jump off the balcony of an apartment, onto its tower's street (ours).
import { balconyJumpFeature } from './balcony-jump-feature.js?v=caf5e39b'; FEATURES.push(balconyJumpFeature);
// R64: Glitch's pickup rules for notes on a greeting street, the Cup of Water, the Faded Heart and the Conch.
import { groundRulesFeature } from './ground-rules-feature.js?v=e86688c6'; FEATURES.push(groundRulesFeature);
// #861: "You discover a useful new item!": the first of a class in the pack (items_added 602-629).
import { itemDiscoveryFeature } from './item-discovery-feature.js?v=69fd9577'; FEATURES.push(itemDiscoveryFeature);
// I378 (#1043): released animals on the Quarter's lot blocks, the same for everyone online (realtime server home_pets.go).
import { quarterPetsMpFeature } from './quarter-pets-mp-feature.js?v=a6826d5f'; FEATURES.push(quarterPetsMpFeature);
// #1257: Glitchmas Crackers pulled between players online, settled by the realtime server (cracker.go).
import { crackerMpFeature } from './cracker-mp-feature.js?v=9d874531'; FEATURES.push(crackerMpFeature);
// The screen rooks of a Rook attack: rooks scratch and peck the screen, the damage heals (RookManager.as; asks rook-attack for rookScreenState).
import { rookScratchFeature } from './rook-scratch-feature.js?v=f3401c34'; FEATURES.push(rookScratchFeature);
import { chickenScareFeature } from './chicken-scare-feature.js?v=297d64f2'; FEATURES.push(chickenScareFeature);
import { gameTeleporterFeature } from './game-teleporter-feature.js?v=f7e4761f'; FEATURES.push(gameTeleporterFeature);
import { levelUpMpFeature } from './level-up-mp-feature.js?v=22659e6d'; FEATURES.push(levelUpMpFeature);
// G982 Pot Luck Day, part A: the chicken costumes (after seasons-feature, whose seasonOn it asks).
import { potLuckFeature } from './pot-luck-feature.js?v=ec787481'; FEATURES.push(potLuckFeature);
import { potLuckFeastFeature } from './pot-luck-feast-feature.js?v=78e6fdce'; FEATURES.push(potLuckFeastFeature);
// G1009 Thanksgiving Day's feast: eat-in-place piles of the week's table food (asks pot-luck-feast for its counts).
import { feastDayFeature } from './feast-day-feature.js?v=e9b71fb8'; FEATURES.push(feastDayFeature);
// G1375 Light the Glitchmas Tree: the town tree project on Groddle Forest Junction (runs through street-jobs' projectApi).
import { glitchmasTreeFeature } from './glitchmas-tree-feature.js?v=88c8036a'; FEATURES.push(glitchmasTreeFeature);
// G1375 slice 2: the Glitchmas Tree keepsake in a home (Light up / Lights out, its lights over the night).
import { glitchmasKeepsakeFeature } from './glitchmas-keepsake-feature.js?v=97cb841d'; FEATURES.push(glitchmasKeepsakeFeature);
// #1173 (ours): Light the fire / Put out the fire on a Fireplace in your own home (js/home-fireplace.js).
import { fireplaceFeature } from './fireplace-feature.js?v=446a4560'; FEATURES.push(fireplaceFeature);
import { calendarFeature } from './calendar-feature.js?v=15d14654'; FEATURES.push(calendarFeature);
// G1195 Happy New Ur: the countdown at the Groddle midnights of December 31, the show and the party street.
import { newUrFeature } from './new-ur-feature.js?v=c5df7022'; FEATURES.push(newUrFeature);
import { newUrPartyFeature } from './new-ur-party-feature.js?v=bc352895'; FEATURES.push(newUrPartyFeature);
// Meteor showers and lone shooting stars in the night sky (ours): started from the console, synced by the server.
import { meteorShowerFeature } from './meteor-shower-feature.js?v=2048f3f1'; FEATURES.push(meteorShowerFeature);
import { rooftopFeature } from './rooftop-feature.js?v=55e73c74'; FEATURES.push(rooftopFeature);
// SKY ORB (ours, Austin 2026-12-12): a sun and moon crossing the sky with the clock, for everyone (Settings turns it off).
import { skyOrbFeature } from './sky-orb-feature.js?v=1e1e2d80'; FEATURES.push(skyOrbFeature);
// #949: the Extremely Rare Items Vendor on Haqiq Cedony at night (ours): solo by the clock, online the server's word.
import { rareVendorFeature } from './rare-vendor-feature.js?v=de8da9ce'; FEATURES.push(rareVendorFeature);
// Austin 2026-12-09: the rare vendor's counted rows (99 Imitation Grichmas Yetis): solo per save, online the world's.
import { rareStockFeature } from './rare-stock-feature.js?v=2966d8f0'; FEATURES.push(rareStockFeature);
// Lane climblab (ours): the climb lab's wall, rope and panel, only on the lab street (?climblab=).
import { climbLabFeature } from './climb-lab-feature.js?v=d572540e'; FEATURES.push(climbLabFeature);
import { streetObjectsFeature } from './street-objects-feature.js?v=c9ff59b3'; FEATURES.push(streetObjectsFeature);
import { realtimeFeature } from './realtime-feature.js?v=c5b7481b'; FEATURES.push(realtimeFeature);
import { accountBackupFeature } from './account-backup-feature.js?v=c94e880c'; FEATURES.push(accountBackupFeature);
