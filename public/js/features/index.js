/**
 * Feature registry (see js/feature-host.js). Add a feature by importing it
 * here and appending it to FEATURES; game.js never needs to change.
 * Order matters only for first-answer hooks (enterGate, query, ecologyOverride).
 */

import { questFlagsFeature } from './quest-flags-feature.js?v=17c6ef48';
import { hellFeature } from './hell-feature.js?v=d8115301';
import { resourceNodesFeature } from './resource-nodes-feature.js?v=6270f777';
import { questOffersFeature } from './quest-offers-feature.js?v=6f474e17';
import { meditationFeature } from './meditation-feature.js?v=45b8f286';
import { teleportationFeature } from './teleportation-feature.js?v=ca40fc41';
import { racesFeature } from './races-feature.js?v=ee733057';
import { mayhemFeature } from './mayhem-feature.js?v=d84f2bbd';
import { crownsFeature } from './crowns-feature.js?v=748e329b';
import { patchesFeature } from './patches-feature.js?v=74a4e346';
import { foxesFeature } from './foxes-feature.js?v=7dbd3571';
import { heliKittiesFeature } from './heli-kitties-feature.js?v=1c26fb0e';
import { homesFeature } from './homes-feature.js?v=c314ee18';
import { rookAttackFeature } from './rook-attack-feature.js?v=db46fb60';
import { streetFurnitureFeature } from './street-furniture-feature.js?v=636f4b2f';
import { doorsFeature } from './doors-feature.js?v=383dc332';
import { locationEventsFeature } from './location-events-feature.js?v=f2727916';
import { puzzlesFeature } from './puzzles-feature.js?v=726f85a6';
import { puzzleScenesFeature } from './puzzle-scenes-feature.js?v=7a60c9a6';
import { streetJobsFeature } from './street-jobs-feature.js?v=3be7989c';
import { imaginationFeature } from './imagination-feature.js?v=db7c2647';
import { supplyFeature } from './supply-feature.js?v=ac100501';
import { giantIconsFeature } from './giant-icons-feature.js?v=1e2c3ec0';
import { rubeFeature } from './rube-feature.js?v=ed917d1c';
import { unlearningFeature } from './unlearning-feature.js?v=76d964a1';
import { dropsFeature } from './drops-feature.js?v=1cea706f';
import { masterGardenFeature } from './master-garden-feature.js?v=6d41cb82';
import { animalHusbandryFeature } from './animal-husbandry-feature.js?v=23c2077d';
import { questInstancesFeature } from './quest-instances-feature.js?v=1fe70c72';
import { partySpacesFeature } from './party-spaces-feature.js?v=30753fb0';
import { seasonsFeature } from './seasons-feature.js?v=f4380cd8';
import { cameraModeFeature } from './camera-mode-feature.js?v=bc6f5b4c';
import { newxpFeature } from './newxp-feature.js?v=a804cb1f';
import { streetMinimapFeature } from './street-minimap-feature.js?v=190d24c2';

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
import { smugglingFeature } from './smuggling-feature.js?v=3abcc20c'; FEATURES.push(smugglingFeature);
import { homeTowerFeature } from './home-tower-feature.js?v=1086f476'; FEATURES.push(homeTowerFeature);
import { secretSpotsFeature } from './secret-spots-feature.js?v=570f5660'; FEATURES.push(secretSpotsFeature);
import { musicblocksFeature } from './musicblocks-feature.js?v=8a45d0f1'; FEATURES.push(musicblocksFeature);
import { shrineHintFeature } from './shrine-hint-feature.js?v=649d7977'; FEATURES.push(shrineHintFeature);
import { towerRoomsFeature } from './tower-rooms-feature.js?v=89f3935c'; FEATURES.push(towerRoomsFeature);
import { midTowerFeature } from './mid-tower-feature.js?v=c9836be4'; FEATURES.push(midTowerFeature);
import { treeDeathFeature } from './tree-death-feature.js?v=123e868c'; FEATURES.push(treeDeathFeature);
import { enchantedForestFeature } from './enchanted-forest-feature.js?v=528c5347'; FEATURES.push(enchantedForestFeature);
import { jujuBanditsFeature } from './juju-bandits-feature.js?v=5c630cba'; FEATURES.push(jujuBanditsFeature);
import { craftybotFeature } from './craftybot-feature.js?v=b405bcee'; FEATURES.push(craftybotFeature);
import { moodDecayFeature } from './mood-decay-feature.js?v=15b72e3c'; FEATURES.push(moodDecayFeature);
import { animalMoodFeature } from './animal-mood-feature.js?v=697f0066'; FEATURES.push(animalMoodFeature);
import { butlerFeature } from './butler-feature.js?v=9bbc86e1'; FEATURES.push(butlerFeature);
import { mailCourierFeature } from './mail-courier-feature.js?v=5048d3d9'; FEATURES.push(mailCourierFeature);
import { pouchFeature } from './elemental-pouch-feature.js?v=aae08d14'; FEATURES.push(pouchFeature);
import { bagsFeature } from './bags-feature.js?v=2fe83385'; FEATURES.push(bagsFeature);
import { hiSignsFeature } from './hi-signs-feature.js?v=73fecfb4'; FEATURES.push(hiSignsFeature);
import { gwendolynRoom23Feature } from './gwendolyn-room-23-feature.js?v=4a0d5e9d'; FEATURES.push(gwendolynRoom23Feature);
import { cubimalRaceFeature } from './cubimal-race-feature.js?v=e133115d'; FEATURES.push(cubimalRaceFeature);
import { symphoniousMaximusFeature } from './symphonious-maximus-feature.js?v=b4805bb8'; FEATURES.push(symphoniousMaximusFeature);
import { hiddenFloorsFeature } from './hidden-floors-feature.js?v=1bb94b95'; FEATURES.push(hiddenFloorsFeature);
// Glitch's Random Hole (items/random_hole.js): touch one and pop out of another on the same street.
import { randomHolesFeature } from './random-holes-feature.js?v=b9d99103'; FEATURES.push(randomHolesFeature);
import { physicsChangersFeature } from './physics-changers-feature.js?v=4faf03e4'; FEATURES.push(physicsChangersFeature);
import { vicarsPeakFeature } from './vicars-peak-feature.js?v=cb444319'; FEATURES.push(vicarsPeakFeature);
import { thornfadLettersFeature } from './thornfad-letters-feature.js?v=7d41a4ab'; FEATURES.push(thornfadLettersFeature);
import { streetToysFeature } from './street-toys-feature.js?v=0e37b728'; FEATURES.push(streetToysFeature);
import { koulatoJarsFeature } from './koulato-jars-feature.js?v=8fa101c9'; FEATURES.push(koulatoJarsFeature);
// #927: a street script's trade with the player (Unnu Slight's dragon eats 80 Broccoli for a Ruby).
import { streetRewardsFeature } from './street-rewards-feature.js?v=d10f16f8'; FEATURES.push(streetRewardsFeature);
import { rebuiltRoomsFeature } from './rebuilt-rooms-feature.js?v=1fff9fd4'; FEATURES.push(rebuiltRoomsFeature);
import { quarterFeature } from './quarter-feature.js?v=a63fc1e7'; FEATURES.push(quarterFeature);
import { treehouseFeature } from './treehouse-feature.js?v=e6607bfe'; FEATURES.push(treehouseFeature);
// Lane treehome1206: the Groddle Gazette, today's copy on one street, needed to buy a treehouse.
import { gazetteFeature } from './gazette-feature.js?v=3af6ac96'; FEATURES.push(gazetteFeature);
import { deadEndsFeature } from './dead-ends-feature.js?v=45f52e93'; FEATURES.push(deadEndsFeature);
import { interrogationRoomFeature } from './interrogation-room-feature.js?v=23ccbd33'; FEATURES.push(interrogationRoomFeature);
import { birthdayPartyFeature } from './birthday-party-feature.js?v=3a5adc9d'; FEATURES.push(birthdayPartyFeature);
import { towerFloorsFeature } from './tower-floors-feature.js?v=502d37c3'; FEATURES.push(towerFloorsFeature);
import { subwayFeature } from './subway-feature.js?v=571317c6'; FEATURES.push(subwayFeature);
import { vendorNpcsFeature } from './vendor-npcs-feature.js?v=28ed25d1'; FEATURES.push(vendorNpcsFeature);
import { powdersFeature } from './powders-feature.js?v=43334a10'; FEATURES.push(powdersFeature);
import { itemVerbsFeature } from './item-verbs-feature.js?v=4ac6f3f7'; FEATURES.push(itemVerbsFeature);
import { artifactsFeature } from './artifacts-feature.js?v=1ebc4310'; FEATURES.push(artifactsFeature);
import { doorDrinkFeature } from './door-drink-feature.js?v=b0a0ff56'; FEATURES.push(doorDrinkFeature);
import { buffTriggersFeature } from './buff-triggers-feature.js?v=80dc4d5a'; FEATURES.push(buffTriggersFeature);
import { snoConesFeature } from './sno-cones-feature.js?v=3d05d8b4'; FEATURES.push(snoConesFeature);
import { bureaucraticHallsFeature } from './bureaucratic-halls-feature.js?v=5601d717'; FEATURES.push(bureaucraticHallsFeature);
import { potionsFeature } from './potions-feature.js?v=153ae781'; FEATURES.push(potionsFeature);
import { purpleJourneyFeature } from './purple-journey-feature.js?v=b8255dc5'; FEATURES.push(purpleJourneyFeature);
import { smallItemsFeature } from './small-items-feature.js?v=205fcd67'; FEATURES.push(smallItemsFeature);
import { crabsFeature } from './crabs-feature.js?v=af7e7155'; FEATURES.push(crabsFeature);
// G1245 (#661, ours): the Vine Radio on a home street, its Choose music sheet and its music.
import { radioFeature } from './vine-radio-feature.js?v=4dbec86f'; FEATURES.push(radioFeature);
import { fireDragonFeature } from './fire-dragon-feature.js?v=8af7b634'; FEATURES.push(fireDragonFeature);
import { hellBarFeature } from './hell-bar-feature.js?v=0b7c2432'; FEATURES.push(hellBarFeature);
import { machineRoomsFeature } from './machine-rooms-feature.js?v=f9f66058'; FEATURES.push(machineRoomsFeature);
import { gardenGuanoFeature } from './garden-guano-feature.js?v=4bd48e5f'; FEATURES.push(gardenGuanoFeature);
import { worldDropFeature } from './world-drop-feature.js?v=9a264ac5'; FEATURES.push(worldDropFeature);
import { gardenNoticesFeature } from './garden-notices-feature.js?v=993bca37'; FEATURES.push(gardenNoticesFeature);
import { soloFeatsFeature } from './solo-feats-feature.js?v=d248795e'; FEATURES.push(soloFeatsFeature);
import { slashCommandsFeature } from './slash-commands-feature.js?v=0126ac58'; FEATURES.push(slashCommandsFeature);
import { hellTicketsFeature } from './hell-tickets-feature.js?v=04771e16'; FEATURES.push(hellTicketsFeature);
// Drinks on Naraka's high ledges (ours from footage, #965): a Spicy Grog in Panka Surazu, an Earthshaker in Mada Tamaha.
import { narakaDrinksFeature } from './naraka-drinks-feature.js?v=d7246054'; FEATURES.push(narakaDrinksFeature);
import { packTreeVerbsFeature } from './pack-tree-verbs-feature.js?v=dfd94059'; FEATURES.push(packTreeVerbsFeature);
import { packToolVerbsFeature } from './pack-tool-verbs-feature.js?v=d81192a9'; FEATURES.push(packToolVerbsFeature);
import { streetSpiritsFeature } from './street-spirits-feature.js?v=5f4ebe3a'; FEATURES.push(streetSpiritsFeature);
import { mapRoutesFeature } from './map-routes-feature.js?v=8d2124d6'; FEATURES.push(mapRoutesFeature);
import { swfFeature } from './swf-feature.js?v=5a51ad5e'; FEATURES.push(swfFeature);
import { machineArtFeature } from './machine-art-feature.js?v=6636dce0'; FEATURES.push(machineArtFeature);
import { conversationsFeature } from './conversations-feature.js?v=5187ef4b'; FEATURES.push(conversationsFeature);
import { quoinShardsFeature } from './quoin-shards-feature.js?v=fb6ca9da'; FEATURES.push(quoinShardsFeature);
import { helpMineFeature } from './help-mine-feature.js?v=3ee2ca7a'; FEATURES.push(helpMineFeature);
import { familiarDialogFeature } from './familiar-dialog-feature.js?v=de030fa9'; FEATURES.push(familiarDialogFeature);
import { spiritLonelinessFeature } from './spirit-loneliness-feature.js?v=0a4f237c'; FEATURES.push(spiritLonelinessFeature);
import { funpickleFeature } from './funpickle-feature.js?v=7425cf19'; FEATURES.push(funpickleFeature);
import { qurazyFeature } from './qurazy-feature.js?v=9e3d8ccb'; FEATURES.push(qurazyFeature);
import { energyDecayFeature } from './energy-decay-feature.js?v=5311c282'; FEATURES.push(energyDecayFeature);
import { partyFeature } from './party-feature.js?v=3292b6a3'; FEATURES.push(partyFeature);
import { sharedQuoinsFeature } from './shared-quoins-feature.js?v=f8745306'; FEATURES.push(sharedQuoinsFeature);
import { tradeFeature } from './trade-feature.js?v=461c6d2d'; FEATURES.push(tradeFeature);
import { ledgerFeature } from './ledger-feature.js?v=9390568d'; FEATURES.push(ledgerFeature);
import { vendorFinderFeature } from './vendor-finder-feature.js?v=e80cd3ee'; FEATURES.push(vendorFinderFeature);
import { buddiesFeature } from './buddies-feature.js?v=829cebea'; FEATURES.push(buddiesFeature);
import { profilesFeature } from './profiles-feature.js?v=fa35ef59'; FEATURES.push(profilesFeature);
import { neighboursMpFeature } from './neighbours-mp-feature.js?v=4be5fbad'; FEATURES.push(neighboursMpFeature);
import { questsMpFeature } from './quests-mp-feature.js?v=d685851f'; FEATURES.push(questsMpFeature);
import { peatQuestMpFeature } from './peat-quest-mp-feature.js?v=3496f255'; FEATURES.push(peatQuestMpFeature);
import { groupsFeature } from './groups-feature.js?v=1b988b4a'; FEATURES.push(groupsFeature);
import { giftsFeature } from './gifts-feature.js?v=b4b1bafe'; FEATURES.push(giftsFeature);
import { auctionsFeature } from './auctions-feature.js?v=f158f444'; FEATURES.push(auctionsFeature);
import { playerMailFeature } from './player-mail-feature.js?v=e0a53243'; FEATURES.push(playerMailFeature);
import { followMpFeature } from './follow-mp-feature.js?v=bc52a39a'; FEATURES.push(followMpFeature);
import { summonMpFeature } from './summon-mp-feature.js?v=dfa81633'; FEATURES.push(summonMpFeature);
import { greetersFeature } from './greeters-feature.js?v=f313bcf3'; FEATURES.push(greetersFeature);
import { hogHaulMpFeature } from './hog-haul-mp-feature.js?v=f9ecf609'; FEATURES.push(hogHaulMpFeature);
import { dropsMpFeature } from './drops-mp-feature.js?v=d983163f'; FEATURES.push(dropsMpFeature);
import { gravesMpFeature } from './graves-mp-feature.js?v=08147781'; FEATURES.push(gravesMpFeature);
import { doorKeysFeature } from './door-keys-feature.js?v=a9cc15a5'; FEATURES.push(doorKeysFeature);
import { spiceStacksFeature } from './spice-stacks-feature.js?v=26530546'; FEATURES.push(spiceStacksFeature);
import { boardsMpFeature } from './boards-mp-feature.js?v=f7ed57a2'; FEATURES.push(boardsMpFeature);
import { bugReportFeature } from './bug-report-feature.js?v=d34bd9d5'; FEATURES.push(bugReportFeature);
import { playerVerbsMpFeature } from './player-verbs-mp-feature.js?v=67c75e23'; FEATURES.push(playerVerbsMpFeature);
import { snapsFeature } from './snaps-feature.js?v=aaabb149'; FEATURES.push(snapsFeature);
import { homeStreetMpFeature } from './home-street-mp-feature.js?v=fcb5f07e'; FEATURES.push(homeStreetMpFeature);
import { swoonerfliesFeature } from './swoonerflies-feature.js?v=35318aaa'; FEATURES.push(swoonerfliesFeature);
import { homePoolMpFeature } from './home-pool-mp-feature.js?v=eda3419c'; FEATURES.push(homePoolMpFeature);
import { yardVerbsMpFeature } from './yard-verbs-mp-feature.js?v=76b53e64'; FEATURES.push(yardVerbsMpFeature);
import { homeMachinesFeature } from './home-machines-feature.js?v=71dbe0ab'; FEATURES.push(homeMachinesFeature);
import { homeStorageFeature } from './home-storage-feature.js?v=a6970357'; FEATURES.push(homeStorageFeature);
// Ours (ideas I353, I241): sit, lie down and nap on home furniture.
import { seatsFeature } from './seats-feature.js?v=c179a516'; FEATURES.push(seatsFeature);
import { codeModeFeature } from './code-mode-feature.js?v=c61e32a7'; FEATURES.push(codeModeFeature);
import { snapFrameFeature } from './snap-frame-feature.js?v=c0333f72'; FEATURES.push(snapFrameFeature);
import { trophyInfoFeature } from './trophy-info-feature.js?v=dd65f4f0'; FEATURES.push(trophyInfoFeature);
import { homeLiveFeature } from './home-live-feature.js?v=2e169d7d'; FEATURES.push(homeLiveFeature);
import { findSellersFeature } from './find-sellers-feature.js?v=5eceeabb'; FEATURES.push(findSellersFeature);
import { questVerbsFeature } from './quest-verbs-feature.js?v=a99bef45'; FEATURES.push(questVerbsFeature);
import { itemVerbsMoreFeature } from './item-verbs-more-feature.js?v=a4886a28'; FEATURES.push(itemVerbsMoreFeature);
import { yourLooksFeature } from './your-looks-feature.js?v=3d1796e8'; FEATURES.push(yourLooksFeature);
import { questPinsFeature } from './quest-pins-feature.js?v=0e07d9a1'; FEATURES.push(questPinsFeature);
import { zoneEffectsFeature } from './zone-effects-feature.js?v=5a97fe09'; FEATURES.push(zoneEffectsFeature);
import { updateReadyFeature } from './update-ready-feature.js?v=9041b632'; FEATURES.push(updateReadyFeature);
import { butlerImFeature } from './butler-im-feature.js?v=32c2b44b'; FEATURES.push(butlerImFeature);
import { playerImFeature } from './player-im-feature.js?v=5eb3444d'; FEATURES.push(playerImFeature);
import { chatReactionsFeature } from './chat-reactions-feature.js?v=e80233f8'; FEATURES.push(chatReactionsFeature);
import { chatThreadsFeature } from './chat-threads-feature.js?v=7e449f34'; FEATURES.push(chatThreadsFeature);
import { presenceMpFeature } from './presence-mp-feature.js?v=21272297'; FEATURES.push(presenceMpFeature);
import { communityMpFeature } from './community-mp-feature.js?v=4449b825'; FEATURES.push(communityMpFeature);
import { questPlateFeature } from './quest-plate-feature.js?v=8082b7d5'; FEATURES.push(questPlateFeature);
import { aggressiveHoeingFeature } from './aggressive-hoeing-feature.js?v=c260c431'; FEATURES.push(aggressiveHoeingFeature);
import { partyScrapingFeature } from './party-scraping-feature.js?v=304dfb07'; FEATURES.push(partyScrapingFeature);
import { gardenGnomeFeature } from './garden-gnome-feature.js?v=194bfbb1'; FEATURES.push(gardenGnomeFeature);
// The staff pet cat (ours, Austin 2026-12-06): an administrator's Heli Kitty on their home street, online only.
import { petCatFeature } from './pet-cat-feature.js?v=049aa514'; FEATURES.push(petCatFeature);
import { collectionTrophiesFeature } from './collection-trophies-feature.js?v=3ad65c3b'; FEATURES.push(collectionTrophiesFeature);
import { recipeMemoryFeature } from './recipe-memory-feature.js?v=f570222e'; FEATURES.push(recipeMemoryFeature);
import { compoundDiscoveryFeature } from './compound-discovery-feature.js?v=d1c7afb7'; FEATURES.push(compoundDiscoveryFeature);
import { sharedGardensFeature } from './shared-gardens-feature.js?v=519a39b0'; FEATURES.push(sharedGardensFeature);
import { sharedPatchesFeature } from './shared-patches-feature.js?v=7ed9b301'; FEATURES.push(sharedPatchesFeature);
import { cubimalBattleFeature } from './cubimal-battle-feature.js?v=50669446'; FEATURES.push(cubimalBattleFeature);
import { chatPurgeFeature } from './chat-purge-feature.js?v=cb6c250d'; FEATURES.push(chatPurgeFeature);
import { streetFixesFeature } from './street-fixes-feature.js?v=06e9f5a2'; FEATURES.push(streetFixesFeature);
// Lane apttower (Austin 2026-12-12, ours): a restored apartment tower's street and lobby (its street project is street-jobs').
import { apartmentTowerRestoreFeature } from './apartment-tower-restore-feature.js?v=3b69169c'; FEATURES.push(apartmentTowerRestoreFeature);
import { skillBubblesFeature } from './skill-bubbles-feature.js?v=9e859d5f'; FEATURES.push(skillBubblesFeature);
// G947 (M3): crews on a home street (help mine, help dig); answers help-mine-feature's queries there.
import { homeCrewMpFeature } from './home-crew-mp-feature.js?v=d33a8a59'; FEATURES.push(homeCrewMpFeature);
// TODAYCARD: the start card's Today panel and nudge for a returning player (asks solo-feats for startCardFeat).
import { startTodayFeature } from './start-today-feature.js?v=a12acd42'; FEATURES.push(startTodayFeature);
// G1312: a finished Group Hall's street, members only, entered from its lot (street-jobs-feature).
import { groupHallStreetFeature } from './group-hall-street-feature.js?v=96b03bd0'; FEATURES.push(groupHallStreetFeature);
// Austin 2026-12-02: the hall work stays off for players until released (js/group-hall-lot.js HALL_FEATURES).
import { hallGatedFeature } from '../group-hall-lot.js?v=ace1c13a';
// Lane hallsocial1203: a group hall's room to decorate together, its cabinet, its members' shop, the open house and Go to my hall (ours).
import { groupHallSocialFeature } from './group-hall-social-feature.js?v=7d359073'; FEATURES.push(hallGatedFeature(groupHallSocialFeature));
// Lane hallbooks1203 (ours): Books bound from notes, and a Group Hall's Bookcase and charter wall.
import { hallBooksFeature } from './hall-books-feature.js?v=98359eb9'; FEATURES.push(hallGatedFeature(hallBooksFeature));
// Lane library408 (ours, I408): a Group Hall's Library: its Annex (or build stage) on the hall street and its reading room's bays.
import { hallLibraryFeature } from './hall-library-feature.js?v=b264b1e4'; FEATURES.push(hallGatedFeature(hallLibraryFeature));
// Lane hallgoals (ours): a group hall's weekly Giant's Request board and its mystery seed (off unless the goals are on too).
import { hallGoalsFeature } from './hall-goals-feature.js?v=5c10c6e4'; FEATURES.push(hallGatedFeature(hallGoalsFeature));
// Lane hallident (ours): a group's bank and vault, the hall's shared hopper, the crest and the ID card (stage 3, off by default).
import { hallExtrasFeature } from './hall-extras-feature.js?v=34ea8ddf'; FEATURES.push(hallGatedFeature(hallExtrasFeature));
// Lane hallshrine (stage 2A, ours): a group hall's shrine to the Giant its members vote for, group favor and its perks.
import { groupHallShrineFeature } from './group-hall-shrine-feature.js?v=f3fff143'; FEATURES.push(hallGatedFeature(groupHallShrineFeature));
// Community maps (phase A): a player's own map plays sealed (its own streets only), no quests, no Rook.
import { communityMapFeature } from './community-map-feature.js?v=6713dc8a'; FEATURES.push(communityMapFeature);
// G683: the Moving Box (ready: nothing packs one yet), shown and unpacked in your house.
import { movingBoxFeature } from './moving-box-feature.js?v=fb75e844'; FEATURES.push(movingBoxFeature);
// Links to items and places in chat (Create Link for Chat: the pack card, the Map's street menu).
import { chatGameLinksFeature } from './chat-game-links-feature.js?v=7e65e6f8'; FEATURES.push(chatGameLinksFeature);
// The Giant's Gut lets you out with a BURP (location.js 289-299).
import { gutBurpFeature } from './gut-burp-feature.js?v=b1c2944a'; FEATURES.push(gutBurpFeature);
// The New Day screen's look back at yesterday (inc_daily_history.js): the day's record, kept in the save.
import { dailyHistoryFeature } from './daily-history-feature.js?v=21acde5e'; FEATURES.push(dailyHistoryFeature);
// Tend-verb bubbles (AIVManager.as): Feed, Pet, Water... over the animal or tree the mouse is on.
import { tendBubblesFeature } from './tend-bubbles-feature.js?v=1345610a'; FEATURES.push(tendBubblesFeature);
// #854: Jump off the balcony of an apartment, onto its tower's street (ours).
import { balconyJumpFeature } from './balcony-jump-feature.js?v=284682d9'; FEATURES.push(balconyJumpFeature);
// R64: Glitch's pickup rules for notes on a greeting street, the Cup of Water, the Faded Heart and the Conch.
import { groundRulesFeature } from './ground-rules-feature.js?v=d188e471'; FEATURES.push(groundRulesFeature);
// #861: "You discover a useful new item!": the first of a class in the pack (items_added 602-629).
import { itemDiscoveryFeature } from './item-discovery-feature.js?v=291c51ee'; FEATURES.push(itemDiscoveryFeature);
// I378 (#1043): released animals on the Quarter's lot blocks, the same for everyone online (realtime server home_pets.go).
import { quarterPetsMpFeature } from './quarter-pets-mp-feature.js?v=c7adc457'; FEATURES.push(quarterPetsMpFeature);
// The screen rooks of a Rook attack: rooks scratch and peck the screen, the damage heals (RookManager.as; asks rook-attack for rookScreenState).
import { rookScratchFeature } from './rook-scratch-feature.js?v=661ca5cb'; FEATURES.push(rookScratchFeature);
import { chickenScareFeature } from './chicken-scare-feature.js?v=02fa2e00'; FEATURES.push(chickenScareFeature);
import { gameTeleporterFeature } from './game-teleporter-feature.js?v=cb794508'; FEATURES.push(gameTeleporterFeature);
import { levelUpMpFeature } from './level-up-mp-feature.js?v=22659e6d'; FEATURES.push(levelUpMpFeature);
// G982 Pot Luck Day, part A: the chicken costumes (after seasons-feature, whose seasonOn it asks).
import { potLuckFeature } from './pot-luck-feature.js?v=c915b864'; FEATURES.push(potLuckFeature);
import { potLuckFeastFeature } from './pot-luck-feast-feature.js?v=04d00951'; FEATURES.push(potLuckFeastFeature);
// G1009 Thanksgiving Day's feast: eat-in-place piles of the week's table food (asks pot-luck-feast for its counts).
import { feastDayFeature } from './feast-day-feature.js?v=970890e3'; FEATURES.push(feastDayFeature);
// G1375 Light the Glitchmas Tree: the town tree project on Groddle Forest Junction (runs through street-jobs' projectApi).
import { glitchmasTreeFeature } from './glitchmas-tree-feature.js?v=c7c1600b'; FEATURES.push(glitchmasTreeFeature);
// G1375 slice 2: the Glitchmas Tree keepsake in a home (Light up / Lights out, its lights over the night).
import { glitchmasKeepsakeFeature } from './glitchmas-keepsake-feature.js?v=edf62d10'; FEATURES.push(glitchmasKeepsakeFeature);
// #1173 (ours): Light the fire / Put out the fire on a Fireplace in your own home (js/home-fireplace.js).
import { fireplaceFeature } from './fireplace-feature.js?v=b6ac9788'; FEATURES.push(fireplaceFeature);
import { calendarFeature } from './calendar-feature.js?v=6df72442'; FEATURES.push(calendarFeature);
// G1195 Happy New Ur: the countdown at the Groddle midnights of December 31, the show and the party street.
import { newUrFeature } from './new-ur-feature.js?v=ca486b03'; FEATURES.push(newUrFeature);
import { newUrPartyFeature } from './new-ur-party-feature.js?v=b6f8fefc'; FEATURES.push(newUrPartyFeature);
// Meteor showers and lone shooting stars in the night sky (ours): started from the console, synced by the server.
import { meteorShowerFeature } from './meteor-shower-feature.js?v=60f7df27'; FEATURES.push(meteorShowerFeature);
import { rooftopFeature } from './rooftop-feature.js?v=6b66a8c5'; FEATURES.push(rooftopFeature);
// SKY ORB (ours, Austin 2026-12-12): a sun and moon crossing the sky with the clock, for everyone (Settings turns it off).
import { skyOrbFeature } from './sky-orb-feature.js?v=f24c76a9'; FEATURES.push(skyOrbFeature);
// #949: the Extremely Rare Items Vendor on Haqiq Cedony at night (ours): solo by the clock, online the server's word.
import { rareVendorFeature } from './rare-vendor-feature.js?v=6483d20f'; FEATURES.push(rareVendorFeature);
// Austin 2026-12-09: the rare vendor's counted rows (99 Imitation Grichmas Yetis): solo per save, online the world's.
import { rareStockFeature } from './rare-stock-feature.js?v=b43fa8e2'; FEATURES.push(rareStockFeature);
import { streetObjectsFeature } from './street-objects-feature.js?v=22dedaed'; FEATURES.push(streetObjectsFeature);
import { realtimeFeature } from './realtime-feature.js?v=f0688e6d'; FEATURES.push(realtimeFeature);
import { accountBackupFeature } from './account-backup-feature.js?v=d8a07c05'; FEATURES.push(accountBackupFeature);
