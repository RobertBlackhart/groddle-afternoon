/**
 * Feature registry (see js/feature-host.js). Add a feature by importing it
 * here and appending it to FEATURES; game.js never needs to change.
 * Order matters only for first-answer hooks (enterGate, query, ecologyOverride).
 */

import { questFlagsFeature } from './quest-flags-feature.js?v=17c6ef48';
import { hellFeature } from './hell-feature.js?v=ed8209d8';
import { resourceNodesFeature } from './resource-nodes-feature.js?v=f0af71aa';
import { questOffersFeature } from './quest-offers-feature.js?v=cbfa11f0';
import { meditationFeature } from './meditation-feature.js?v=21987058';
import { teleportationFeature } from './teleportation-feature.js?v=a6defcc2';
import { racesFeature } from './races-feature.js?v=d9a3b2a6';
import { mayhemFeature } from './mayhem-feature.js?v=4548337a';
import { crownsFeature } from './crowns-feature.js?v=8207e751';
import { patchesFeature } from './patches-feature.js?v=928e3f9a';
import { foxesFeature } from './foxes-feature.js?v=03e3efde';
import { heliKittiesFeature } from './heli-kitties-feature.js?v=299414aa';
import { homesFeature } from './homes-feature.js?v=aa340113';
import { rookAttackFeature } from './rook-attack-feature.js?v=83b83d49';
import { streetFurnitureFeature } from './street-furniture-feature.js?v=3db6460a';
import { doorsFeature } from './doors-feature.js?v=b06b2157';
import { locationEventsFeature } from './location-events-feature.js?v=f8c9e427';
import { puzzlesFeature } from './puzzles-feature.js?v=b2e8d43d';
import { puzzleScenesFeature } from './puzzle-scenes-feature.js?v=e38e3bec';
import { streetJobsFeature } from './street-jobs-feature.js?v=f7ad3459';
import { imaginationFeature } from './imagination-feature.js?v=d31142ad';
import { supplyFeature } from './supply-feature.js?v=1586f855';
import { giantIconsFeature } from './giant-icons-feature.js?v=138acbc1';
import { rubeFeature } from './rube-feature.js?v=943a6e24';
import { unlearningFeature } from './unlearning-feature.js?v=efe16c0a';
import { dropsFeature } from './drops-feature.js?v=a1891f4a';
import { masterGardenFeature } from './master-garden-feature.js?v=67e55e5c';
import { animalHusbandryFeature } from './animal-husbandry-feature.js?v=85165916';
import { questInstancesFeature } from './quest-instances-feature.js?v=698b8c7e';
import { partySpacesFeature } from './party-spaces-feature.js?v=a7ae778f';
import { seasonsFeature } from './seasons-feature.js?v=241334c7';
import { cameraModeFeature } from './camera-mode-feature.js?v=23c75770';
import { newxpFeature } from './newxp-feature.js?v=d0ed4f68';
import { streetMinimapFeature } from './street-minimap-feature.js?v=6f5c7880';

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
import { smugglingFeature } from './smuggling-feature.js?v=05341059'; FEATURES.push(smugglingFeature);
import { homeTowerFeature } from './home-tower-feature.js?v=4f13a92f'; FEATURES.push(homeTowerFeature);
import { secretSpotsFeature } from './secret-spots-feature.js?v=afe2bb90'; FEATURES.push(secretSpotsFeature);
import { musicblocksFeature } from './musicblocks-feature.js?v=b42a4cea'; FEATURES.push(musicblocksFeature);
import { shrineHintFeature } from './shrine-hint-feature.js?v=a767f1fe'; FEATURES.push(shrineHintFeature);
import { towerRoomsFeature } from './tower-rooms-feature.js?v=11b4e5ea'; FEATURES.push(towerRoomsFeature);
import { midTowerFeature } from './mid-tower-feature.js?v=152a5613'; FEATURES.push(midTowerFeature);
import { treeDeathFeature } from './tree-death-feature.js?v=d1f89e2f'; FEATURES.push(treeDeathFeature);
import { enchantedForestFeature } from './enchanted-forest-feature.js?v=26d54f8d'; FEATURES.push(enchantedForestFeature);
import { jujuBanditsFeature } from './juju-bandits-feature.js?v=ffd9696c'; FEATURES.push(jujuBanditsFeature);
import { craftybotFeature } from './craftybot-feature.js?v=01160fd1'; FEATURES.push(craftybotFeature);
import { moodDecayFeature } from './mood-decay-feature.js?v=d117325c'; FEATURES.push(moodDecayFeature);
import { animalMoodFeature } from './animal-mood-feature.js?v=b50d0c20'; FEATURES.push(animalMoodFeature);
import { butlerFeature } from './butler-feature.js?v=3700ea0a'; FEATURES.push(butlerFeature);
import { mailCourierFeature } from './mail-courier-feature.js?v=c8cf7d80'; FEATURES.push(mailCourierFeature);
import { pouchFeature } from './elemental-pouch-feature.js?v=28fa207d'; FEATURES.push(pouchFeature);
import { bagsFeature } from './bags-feature.js?v=cd53df50'; FEATURES.push(bagsFeature);
import { hiSignsFeature } from './hi-signs-feature.js?v=f1447fbc'; FEATURES.push(hiSignsFeature);
import { gwendolynRoom23Feature } from './gwendolyn-room-23-feature.js?v=9b1de860'; FEATURES.push(gwendolynRoom23Feature);
import { cubimalRaceFeature } from './cubimal-race-feature.js?v=ea8193a0'; FEATURES.push(cubimalRaceFeature);
import { symphoniousMaximusFeature } from './symphonious-maximus-feature.js?v=14083349'; FEATURES.push(symphoniousMaximusFeature);
import { hiddenFloorsFeature } from './hidden-floors-feature.js?v=397236bc'; FEATURES.push(hiddenFloorsFeature);
// Glitch's Random Hole (items/random_hole.js): touch one and pop out of another on the same street.
import { randomHolesFeature } from './random-holes-feature.js?v=4d7ccfbc'; FEATURES.push(randomHolesFeature);
import { physicsChangersFeature } from './physics-changers-feature.js?v=229f18bf'; FEATURES.push(physicsChangersFeature);
import { vicarsPeakFeature } from './vicars-peak-feature.js?v=ad289f22'; FEATURES.push(vicarsPeakFeature);
import { thornfadLettersFeature } from './thornfad-letters-feature.js?v=0f899a36'; FEATURES.push(thornfadLettersFeature);
import { streetToysFeature } from './street-toys-feature.js?v=9b10972f'; FEATURES.push(streetToysFeature);
import { koulatoJarsFeature } from './koulato-jars-feature.js?v=48886c85'; FEATURES.push(koulatoJarsFeature);
// #927: a street script's trade with the player (Unnu Slight's dragon eats 80 Broccoli for a Ruby).
import { streetRewardsFeature } from './street-rewards-feature.js?v=0cb91277'; FEATURES.push(streetRewardsFeature);
import { rebuiltRoomsFeature } from './rebuilt-rooms-feature.js?v=2382e84e'; FEATURES.push(rebuiltRoomsFeature);
import { quarterFeature } from './quarter-feature.js?v=68dea2e9'; FEATURES.push(quarterFeature);
import { treehouseFeature } from './treehouse-feature.js?v=5c61277d'; FEATURES.push(treehouseFeature);
// Lane treehome1206: the Groddle Gazette, today's copy on one street, needed to buy a treehouse.
import { gazetteFeature } from './gazette-feature.js?v=0445d14c'; FEATURES.push(gazetteFeature);
import { deadEndsFeature } from './dead-ends-feature.js?v=4b7c40f6'; FEATURES.push(deadEndsFeature);
import { interrogationRoomFeature } from './interrogation-room-feature.js?v=ac4b91f7'; FEATURES.push(interrogationRoomFeature);
import { birthdayPartyFeature } from './birthday-party-feature.js?v=8b4cd26c'; FEATURES.push(birthdayPartyFeature);
import { testerLabFeature } from './tester-lab-feature.js?v=cc70c240'; FEATURES.push(testerLabFeature);
import { hostEventFeature } from './host-event-feature.js?v=a0f047f0'; FEATURES.push(hostEventFeature);
import { finderFeature } from './finder-feature.js?v=02cea355'; FEATURES.push(finderFeature);
import { towerFloorsFeature } from './tower-floors-feature.js?v=33d6c422'; FEATURES.push(towerFloorsFeature);
import { subwayFeature } from './subway-feature.js?v=9233055e'; FEATURES.push(subwayFeature);
import { vendorNpcsFeature } from './vendor-npcs-feature.js?v=7a68f047'; FEATURES.push(vendorNpcsFeature);
import { powdersFeature } from './powders-feature.js?v=2d6191f5'; FEATURES.push(powdersFeature);
import { itemVerbsFeature } from './item-verbs-feature.js?v=ea3df0de'; FEATURES.push(itemVerbsFeature);
import { artifactsFeature } from './artifacts-feature.js?v=65c7888d'; FEATURES.push(artifactsFeature);
import { doorDrinkFeature } from './door-drink-feature.js?v=cec7a125'; FEATURES.push(doorDrinkFeature);
import { buffTriggersFeature } from './buff-triggers-feature.js?v=f17a7735'; FEATURES.push(buffTriggersFeature);
import { snoConesFeature } from './sno-cones-feature.js?v=3aaaaae3'; FEATURES.push(snoConesFeature);
import { bureaucraticHallsFeature } from './bureaucratic-halls-feature.js?v=4b1af993'; FEATURES.push(bureaucraticHallsFeature);
import { potionsFeature } from './potions-feature.js?v=e3bb44dd'; FEATURES.push(potionsFeature);
import { purpleJourneyFeature } from './purple-journey-feature.js?v=3cd19ce7'; FEATURES.push(purpleJourneyFeature);
import { smallItemsFeature } from './small-items-feature.js?v=dceae0f8'; FEATURES.push(smallItemsFeature);
import { crabsFeature } from './crabs-feature.js?v=9e6414be'; FEATURES.push(crabsFeature);
// G1245 (#661, ours): the Vine Radio on a home street, its Choose music sheet and its music.
import { radioFeature } from './vine-radio-feature.js?v=1364e94a'; FEATURES.push(radioFeature);
import { fireDragonFeature } from './fire-dragon-feature.js?v=3262e0c0'; FEATURES.push(fireDragonFeature);
import { hellBarFeature } from './hell-bar-feature.js?v=d1c03734'; FEATURES.push(hellBarFeature);
import { machineRoomsFeature } from './machine-rooms-feature.js?v=c549f357'; FEATURES.push(machineRoomsFeature);
import { gardenGuanoFeature } from './garden-guano-feature.js?v=28a67c6e'; FEATURES.push(gardenGuanoFeature);
import { worldDropFeature } from './world-drop-feature.js?v=b98d9cc8'; FEATURES.push(worldDropFeature);
import { gardenNoticesFeature } from './garden-notices-feature.js?v=60cc7c16'; FEATURES.push(gardenNoticesFeature);
import { soloFeatsFeature } from './solo-feats-feature.js?v=74060025'; FEATURES.push(soloFeatsFeature);
import { slashCommandsFeature } from './slash-commands-feature.js?v=190ad7ec'; FEATURES.push(slashCommandsFeature);
import { hellTicketsFeature } from './hell-tickets-feature.js?v=57cdaa0a'; FEATURES.push(hellTicketsFeature);
// Drinks on Naraka's high ledges (ours from footage, #965): a Spicy Grog in Panka Surazu, an Earthshaker in Mada Tamaha.
import { narakaDrinksFeature } from './naraka-drinks-feature.js?v=3e6c3b7a'; FEATURES.push(narakaDrinksFeature);
import { packTreeVerbsFeature } from './pack-tree-verbs-feature.js?v=525d952a'; FEATURES.push(packTreeVerbsFeature);
import { packToolVerbsFeature } from './pack-tool-verbs-feature.js?v=d703dcdd'; FEATURES.push(packToolVerbsFeature);
import { streetSpiritsFeature } from './street-spirits-feature.js?v=bc257d2c'; FEATURES.push(streetSpiritsFeature);
import { mapRoutesFeature } from './map-routes-feature.js?v=610f02f4'; FEATURES.push(mapRoutesFeature);
import { swfFeature } from './swf-feature.js?v=7a22e2af'; FEATURES.push(swfFeature);
import { machineArtFeature } from './machine-art-feature.js?v=c47a6cdc'; FEATURES.push(machineArtFeature);
import { conversationsFeature } from './conversations-feature.js?v=6cfd0780'; FEATURES.push(conversationsFeature);
import { quoinShardsFeature } from './quoin-shards-feature.js?v=ff87b23f'; FEATURES.push(quoinShardsFeature);
import { helpMineFeature } from './help-mine-feature.js?v=df4626bc'; FEATURES.push(helpMineFeature);
import { familiarDialogFeature } from './familiar-dialog-feature.js?v=de030fa9'; FEATURES.push(familiarDialogFeature);
import { spiritLonelinessFeature } from './spirit-loneliness-feature.js?v=217bbd50'; FEATURES.push(spiritLonelinessFeature);
import { funpickleFeature } from './funpickle-feature.js?v=d46ed4b1'; FEATURES.push(funpickleFeature);
import { qurazyFeature } from './qurazy-feature.js?v=47c7e4fc'; FEATURES.push(qurazyFeature);
import { energyDecayFeature } from './energy-decay-feature.js?v=76a86c05'; FEATURES.push(energyDecayFeature);
import { partyFeature } from './party-feature.js?v=601c6360'; FEATURES.push(partyFeature);
import { sharedQuoinsFeature } from './shared-quoins-feature.js?v=984657b6'; FEATURES.push(sharedQuoinsFeature);
import { tradeFeature } from './trade-feature.js?v=f3edb44d'; FEATURES.push(tradeFeature);
import { ledgerFeature } from './ledger-feature.js?v=e684e2bf'; FEATURES.push(ledgerFeature);
import { vendorFinderFeature } from './vendor-finder-feature.js?v=77b81212'; FEATURES.push(vendorFinderFeature);
import { buddiesFeature } from './buddies-feature.js?v=814b8919'; FEATURES.push(buddiesFeature);
import { profilesFeature } from './profiles-feature.js?v=d6a4fdf0'; FEATURES.push(profilesFeature);
import { neighboursMpFeature } from './neighbours-mp-feature.js?v=536d1442'; FEATURES.push(neighboursMpFeature);
import { questsMpFeature } from './quests-mp-feature.js?v=81704a15'; FEATURES.push(questsMpFeature);
import { peatQuestMpFeature } from './peat-quest-mp-feature.js?v=5669d348'; FEATURES.push(peatQuestMpFeature);
import { groupsFeature } from './groups-feature.js?v=ce3e0d09'; FEATURES.push(groupsFeature);
import { giftsFeature } from './gifts-feature.js?v=6c600be5'; FEATURES.push(giftsFeature);
import { auctionsFeature } from './auctions-feature.js?v=14648e8d'; FEATURES.push(auctionsFeature);
import { playerMailFeature } from './player-mail-feature.js?v=c0bdf020'; FEATURES.push(playerMailFeature);
import { followMpFeature } from './follow-mp-feature.js?v=ae647093'; FEATURES.push(followMpFeature);
import { summonMpFeature } from './summon-mp-feature.js?v=fbc15111'; FEATURES.push(summonMpFeature);
import { greetersFeature } from './greeters-feature.js?v=c99febe0'; FEATURES.push(greetersFeature);
import { hogHaulMpFeature } from './hog-haul-mp-feature.js?v=21a416cb'; FEATURES.push(hogHaulMpFeature);
import { dropsMpFeature } from './drops-mp-feature.js?v=4e103f06'; FEATURES.push(dropsMpFeature);
import { gravesMpFeature } from './graves-mp-feature.js?v=b73ef53d'; FEATURES.push(gravesMpFeature);
import { doorKeysFeature } from './door-keys-feature.js?v=7f5bcb87'; FEATURES.push(doorKeysFeature);
import { spiceStacksFeature } from './spice-stacks-feature.js?v=b67b4e8e'; FEATURES.push(spiceStacksFeature);
import { boardsMpFeature } from './boards-mp-feature.js?v=771c80c2'; FEATURES.push(boardsMpFeature);
import { bugReportFeature } from './bug-report-feature.js?v=303ee8b1'; FEATURES.push(bugReportFeature);
import { playerVerbsMpFeature } from './player-verbs-mp-feature.js?v=fd1cec33'; FEATURES.push(playerVerbsMpFeature);
import { snapsFeature } from './snaps-feature.js?v=4854caa5'; FEATURES.push(snapsFeature);
import { homeStreetMpFeature } from './home-street-mp-feature.js?v=99cf36ea'; FEATURES.push(homeStreetMpFeature);
import { swoonerfliesFeature } from './swoonerflies-feature.js?v=98e32da3'; FEATURES.push(swoonerfliesFeature);
import { homePoolMpFeature } from './home-pool-mp-feature.js?v=eda3419c'; FEATURES.push(homePoolMpFeature);
import { yardVerbsMpFeature } from './yard-verbs-mp-feature.js?v=25eee88b'; FEATURES.push(yardVerbsMpFeature);
import { homeMachinesFeature } from './home-machines-feature.js?v=837d1e85'; FEATURES.push(homeMachinesFeature);
import { homeStorageFeature } from './home-storage-feature.js?v=3e56ab7d'; FEATURES.push(homeStorageFeature);
// Ours (ideas I353, I241): sit, lie down and nap on home furniture.
import { seatsFeature } from './seats-feature.js?v=cae290c8'; FEATURES.push(seatsFeature);
import { codeModeFeature } from './code-mode-feature.js?v=64ab491d'; FEATURES.push(codeModeFeature);
import { snapFrameFeature } from './snap-frame-feature.js?v=e19d093c'; FEATURES.push(snapFrameFeature);
import { trophyInfoFeature } from './trophy-info-feature.js?v=739bf436'; FEATURES.push(trophyInfoFeature);
import { homeLiveFeature } from './home-live-feature.js?v=75780c1f'; FEATURES.push(homeLiveFeature);
import { findSellersFeature } from './find-sellers-feature.js?v=5b396e2e'; FEATURES.push(findSellersFeature);
import { questVerbsFeature } from './quest-verbs-feature.js?v=d7e0f84a'; FEATURES.push(questVerbsFeature);
import { itemVerbsMoreFeature } from './item-verbs-more-feature.js?v=a4ecf626'; FEATURES.push(itemVerbsMoreFeature);
import { yourLooksFeature } from './your-looks-feature.js?v=14e3dae5'; FEATURES.push(yourLooksFeature);
import { clothingSetsFeature } from './clothing-sets-feature.js?v=51c5f4fa'; FEATURES.push(clothingSetsFeature);
import { questPinsFeature } from './quest-pins-feature.js?v=0e07d9a1'; FEATURES.push(questPinsFeature);
import { zoneEffectsFeature } from './zone-effects-feature.js?v=71af110a'; FEATURES.push(zoneEffectsFeature);
import { updateReadyFeature } from './update-ready-feature.js?v=e097a686'; FEATURES.push(updateReadyFeature);
import { butlerImFeature } from './butler-im-feature.js?v=08bee7fe'; FEATURES.push(butlerImFeature);
import { playerImFeature } from './player-im-feature.js?v=a0d82dc2'; FEATURES.push(playerImFeature);
import { chatReactionsFeature } from './chat-reactions-feature.js?v=e80233f8'; FEATURES.push(chatReactionsFeature);
import { chatThreadsFeature } from './chat-threads-feature.js?v=c3e3b604'; FEATURES.push(chatThreadsFeature);
import { presenceMpFeature } from './presence-mp-feature.js?v=21272297'; FEATURES.push(presenceMpFeature);
import { communityMpFeature } from './community-mp-feature.js?v=8da2ec84'; FEATURES.push(communityMpFeature);
import { questPlateFeature } from './quest-plate-feature.js?v=8082b7d5'; FEATURES.push(questPlateFeature);
import { aggressiveHoeingFeature } from './aggressive-hoeing-feature.js?v=424b6fc9'; FEATURES.push(aggressiveHoeingFeature);
import { partyScrapingFeature } from './party-scraping-feature.js?v=751b5653'; FEATURES.push(partyScrapingFeature);
import { gardenGnomeFeature } from './garden-gnome-feature.js?v=70fb6da2'; FEATURES.push(gardenGnomeFeature);
// The staff pet cat (ours, Austin 2026-12-06): an administrator's Heli Kitty on their home street, online only.
import { petCatFeature } from './pet-cat-feature.js?v=e90e243c'; FEATURES.push(petCatFeature);
import { collectionTrophiesFeature } from './collection-trophies-feature.js?v=51e8e410'; FEATURES.push(collectionTrophiesFeature);
import { recipeMemoryFeature } from './recipe-memory-feature.js?v=7456c588'; FEATURES.push(recipeMemoryFeature);
import { compoundDiscoveryFeature } from './compound-discovery-feature.js?v=12f05733'; FEATURES.push(compoundDiscoveryFeature);
import { sharedGardensFeature } from './shared-gardens-feature.js?v=35ad2326'; FEATURES.push(sharedGardensFeature);
import { sharedPatchesFeature } from './shared-patches-feature.js?v=07b51811'; FEATURES.push(sharedPatchesFeature);
import { cubimalBattleFeature } from './cubimal-battle-feature.js?v=5f38bb7f'; FEATURES.push(cubimalBattleFeature);
import { chatPurgeFeature } from './chat-purge-feature.js?v=cb6c250d'; FEATURES.push(chatPurgeFeature);
import { streetFixesFeature } from './street-fixes-feature.js?v=87a012ab'; FEATURES.push(streetFixesFeature);
// Lane apttower (Austin 2026-12-12, ours): a restored apartment tower's street and lobby (its street project is street-jobs').
import { apartmentTowerRestoreFeature } from './apartment-tower-restore-feature.js?v=b22d7c0c'; FEATURES.push(apartmentTowerRestoreFeature);
import { skillBubblesFeature } from './skill-bubbles-feature.js?v=f6c4e758'; FEATURES.push(skillBubblesFeature);
// G947 (M3): crews on a home street (help mine, help dig); answers help-mine-feature's queries there.
import { homeCrewMpFeature } from './home-crew-mp-feature.js?v=b1dec431'; FEATURES.push(homeCrewMpFeature);
// TODAYCARD: the start card's Today panel and nudge for a returning player (asks solo-feats for startCardFeat).
import { startTodayFeature } from './start-today-feature.js?v=8cef570a'; FEATURES.push(startTodayFeature);
// G1312: a finished Group Hall's street, members only, entered from its lot (street-jobs-feature).
import { groupHallStreetFeature } from './group-hall-street-feature.js?v=6b983c35'; FEATURES.push(groupHallStreetFeature);
// Austin 2026-12-02: the hall work stays off for players until released (js/group-hall-lot.js HALL_FEATURES).
import { hallGatedFeature } from '../group-hall-lot.js?v=de13fe0c';
// Lane hallsocial1203: a group hall's room to decorate together, its cabinet, its members' shop, the open house and Go to my hall (ours).
import { groupHallSocialFeature } from './group-hall-social-feature.js?v=9bbb7963'; FEATURES.push(hallGatedFeature(groupHallSocialFeature));
// Lane hallbooks1203 (ours): Books bound from notes, and a Group Hall's Bookcase and charter wall.
import { hallBooksFeature } from './hall-books-feature.js?v=507b062b'; FEATURES.push(hallGatedFeature(hallBooksFeature));
// Lane library408 (ours, I408): a Group Hall's Library: its Annex (or build stage) on the hall street and its reading room's bays.
import { hallLibraryFeature } from './hall-library-feature.js?v=f0aa3406'; FEATURES.push(hallGatedFeature(hallLibraryFeature));
// Lane hallgoals (ours): a group hall's weekly Giant's Request board and its mystery seed (off unless the goals are on too).
import { hallGoalsFeature } from './hall-goals-feature.js?v=b9fb86a4'; FEATURES.push(hallGatedFeature(hallGoalsFeature));
// Lane hallident (ours): a group's bank and vault, the hall's shared hopper, the crest and the ID card (stage 3, off by default).
import { hallExtrasFeature } from './hall-extras-feature.js?v=74032eb2'; FEATURES.push(hallGatedFeature(hallExtrasFeature));
// Lane hallshrine (stage 2A, ours): a group hall's shrine to the Giant its members vote for, group favor and its perks.
import { groupHallShrineFeature } from './group-hall-shrine-feature.js?v=212e92c2'; FEATURES.push(hallGatedFeature(groupHallShrineFeature));
// Community maps (phase A): a player's own map plays sealed (its own streets only), no quests, no Rook.
import { communityMapFeature } from './community-map-feature.js?v=6713dc8a'; FEATURES.push(communityMapFeature);
// G683: the Moving Box (ready: nothing packs one yet), shown and unpacked in your house.
import { movingBoxFeature } from './moving-box-feature.js?v=53d5ac09'; FEATURES.push(movingBoxFeature);
// Links to items and places in chat (Create Link for Chat: the pack card, the Map's street menu).
import { chatGameLinksFeature } from './chat-game-links-feature.js?v=2d46ad62'; FEATURES.push(chatGameLinksFeature);
// Snap cards in chat (ours, Austin 2026-12-13): a click on one opens the Snap over the game (js/snap-links.js).
import { chatSnapsFeature } from './chat-snaps-feature.js?v=fcad05f7'; FEATURES.push(chatSnapsFeature);
// The Giant's Gut lets you out with a BURP (location.js 289-299).
import { gutBurpFeature } from './gut-burp-feature.js?v=b1c2944a'; FEATURES.push(gutBurpFeature);
// The New Day screen's look back at yesterday (inc_daily_history.js): the day's record, kept in the save.
import { dailyHistoryFeature } from './daily-history-feature.js?v=64b9d9ea'; FEATURES.push(dailyHistoryFeature);
// Tend-verb bubbles (AIVManager.as): Feed, Pet, Water... over the animal or tree the mouse is on.
import { tendBubblesFeature } from './tend-bubbles-feature.js?v=e20962c6'; FEATURES.push(tendBubblesFeature);
// #854: Jump off the balcony of an apartment, onto its tower's street (ours).
import { balconyJumpFeature } from './balcony-jump-feature.js?v=4a7f7957'; FEATURES.push(balconyJumpFeature);
// R64: Glitch's pickup rules for notes on a greeting street, the Cup of Water, the Faded Heart and the Conch.
import { groundRulesFeature } from './ground-rules-feature.js?v=cfec7ba9'; FEATURES.push(groundRulesFeature);
// #861: "You discover a useful new item!": the first of a class in the pack (items_added 602-629).
import { itemDiscoveryFeature } from './item-discovery-feature.js?v=76c88cb3'; FEATURES.push(itemDiscoveryFeature);
// I378 (#1043): released animals on the Quarter's lot blocks, the same for everyone online (realtime server home_pets.go).
import { quarterPetsMpFeature } from './quarter-pets-mp-feature.js?v=e81aa6ea'; FEATURES.push(quarterPetsMpFeature);
// #1257: Glitchmas Crackers pulled between players online, settled by the realtime server (cracker.go).
import { crackerMpFeature } from './cracker-mp-feature.js?v=0ad43cd0'; FEATURES.push(crackerMpFeature);
// The screen rooks of a Rook attack: rooks scratch and peck the screen, the damage heals (RookManager.as; asks rook-attack for rookScreenState).
import { rookScratchFeature } from './rook-scratch-feature.js?v=b5cb8580'; FEATURES.push(rookScratchFeature);
import { chickenScareFeature } from './chicken-scare-feature.js?v=c25dea78'; FEATURES.push(chickenScareFeature);
import { gameTeleporterFeature } from './game-teleporter-feature.js?v=d7414594'; FEATURES.push(gameTeleporterFeature);
import { levelUpMpFeature } from './level-up-mp-feature.js?v=22659e6d'; FEATURES.push(levelUpMpFeature);
// G982 Pot Luck Day, part A: the chicken costumes (after seasons-feature, whose seasonOn it asks).
import { potLuckFeature } from './pot-luck-feature.js?v=0d350715'; FEATURES.push(potLuckFeature);
import { potLuckFeastFeature } from './pot-luck-feast-feature.js?v=b6a175f9'; FEATURES.push(potLuckFeastFeature);
// G1009 Thanksgiving Day's feast: eat-in-place piles of the week's table food (asks pot-luck-feast for its counts).
import { feastDayFeature } from './feast-day-feature.js?v=118256ed'; FEATURES.push(feastDayFeature);
// G1375 Light the Glitchmas Tree: the town tree project on Groddle Forest Junction (runs through street-jobs' projectApi).
import { glitchmasTreeFeature } from './glitchmas-tree-feature.js?v=6a3a53d1'; FEATURES.push(glitchmasTreeFeature);
// G1375 slice 2: the Glitchmas Tree keepsake in a home (Light up / Lights out, its lights over the night).
import { glitchmasKeepsakeFeature } from './glitchmas-keepsake-feature.js?v=b19294bc'; FEATURES.push(glitchmasKeepsakeFeature);
// #1173 (ours): Light the fire / Put out the fire on a Fireplace in your own home (js/home-fireplace.js).
import { fireplaceFeature } from './fireplace-feature.js?v=4782cc07'; FEATURES.push(fireplaceFeature);
import { calendarFeature } from './calendar-feature.js?v=4f341d90'; FEATURES.push(calendarFeature);
// G1195 Happy New Ur: the countdown at the Groddle midnights of December 31, the show and the party street.
import { newUrFeature } from './new-ur-feature.js?v=2cc4d58c'; FEATURES.push(newUrFeature);
import { newUrPartyFeature } from './new-ur-party-feature.js?v=d5a0c6c6'; FEATURES.push(newUrPartyFeature);
// Meteor showers and lone shooting stars in the night sky (ours): started from the console, synced by the server.
import { meteorShowerFeature } from './meteor-shower-feature.js?v=2048f3f1'; FEATURES.push(meteorShowerFeature);
import { rooftopFeature } from './rooftop-feature.js?v=55e73c74'; FEATURES.push(rooftopFeature);
// SKY ORB (ours, Austin 2026-12-12): a sun and moon crossing the sky with the clock, for everyone (Settings turns it off).
import { skyOrbFeature } from './sky-orb-feature.js?v=afb7a61d'; FEATURES.push(skyOrbFeature);
// #949: the Extremely Rare Items Vendor on Haqiq Cedony at night (ours): solo by the clock, online the server's word.
import { rareVendorFeature } from './rare-vendor-feature.js?v=90be1c13'; FEATURES.push(rareVendorFeature);
// Austin 2026-12-09: the rare vendor's counted rows (99 Imitation Grichmas Yetis): solo per save, online the world's.
import { rareStockFeature } from './rare-stock-feature.js?v=8a91fa3a'; FEATURES.push(rareStockFeature);
// Lane climblab (ours): the climb lab's wall, rope and panel, only on the lab street (?climblab=).
import { climbLabFeature } from './climb-lab-feature.js?v=c777f196'; FEATURES.push(climbLabFeature);
import { streetObjectsFeature } from './street-objects-feature.js?v=6bc1bff9'; FEATURES.push(streetObjectsFeature);
import { realtimeFeature } from './realtime-feature.js?v=375b82f5'; FEATURES.push(realtimeFeature);
import { accountBackupFeature } from './account-backup-feature.js?v=c1a76555'; FEATURES.push(accountBackupFeature);
