/**
 * Feature registry (see js/feature-host.js). Add a feature by importing it
 * here and appending it to FEATURES; game.js never needs to change.
 * Order matters only for first-answer hooks (enterGate, query, ecologyOverride).
 */

import { questFlagsFeature } from './quest-flags-feature.js?v=17c6ef48';
import { hellFeature } from './hell-feature.js?v=3d5b2bce';
import { resourceNodesFeature } from './resource-nodes-feature.js?v=b787a53b';
import { questOffersFeature } from './quest-offers-feature.js?v=fcf1d95c';
import { meditationFeature } from './meditation-feature.js?v=cbae22e8';
import { teleportationFeature } from './teleportation-feature.js?v=0a22dddb';
import { racesFeature } from './races-feature.js?v=65c7baee';
import { mayhemFeature } from './mayhem-feature.js?v=d6505c29';
import { crownsFeature } from './crowns-feature.js?v=831b4a91';
import { patchesFeature } from './patches-feature.js?v=2e01227a';
import { foxesFeature } from './foxes-feature.js?v=23d0fdd4';
import { heliKittiesFeature } from './heli-kitties-feature.js?v=bb1cfb3f';
import { homesFeature } from './homes-feature.js?v=5b355bcb';
import { rookAttackFeature } from './rook-attack-feature.js?v=ff3cec2f';
import { streetFurnitureFeature } from './street-furniture-feature.js?v=ce49a0a1';
import { doorsFeature } from './doors-feature.js?v=cbb3fbd2';
import { locationEventsFeature } from './location-events-feature.js?v=587dd9af';
import { puzzlesFeature } from './puzzles-feature.js?v=c7731673';
import { puzzleScenesFeature } from './puzzle-scenes-feature.js?v=54b7ef2a';
import { streetJobsFeature } from './street-jobs-feature.js?v=3cfeed18';
import { imaginationFeature } from './imagination-feature.js?v=d152021f';
import { supplyFeature } from './supply-feature.js?v=60b63263';
import { giantIconsFeature } from './giant-icons-feature.js?v=fe0411c4';
import { rubeFeature } from './rube-feature.js?v=86da6616';
import { unlearningFeature } from './unlearning-feature.js?v=d137c92a';
import { dropsFeature } from './drops-feature.js?v=680e697c';
import { masterGardenFeature } from './master-garden-feature.js?v=8a3a7fc3';
import { animalHusbandryFeature } from './animal-husbandry-feature.js?v=26a0b993';
import { questInstancesFeature } from './quest-instances-feature.js?v=5b0ab88c';
import { partySpacesFeature } from './party-spaces-feature.js?v=a7592563';
import { seasonsFeature } from './seasons-feature.js?v=ffe50704';
import { cameraModeFeature } from './camera-mode-feature.js?v=d5b116a6';
import { newxpFeature } from './newxp-feature.js?v=b557781b';
import { streetMinimapFeature } from './street-minimap-feature.js?v=30eb6d9e';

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
import { smugglingFeature } from './smuggling-feature.js?v=fc3b2f9e'; FEATURES.push(smugglingFeature);
import { homeTowerFeature } from './home-tower-feature.js?v=6d7f6d3c'; FEATURES.push(homeTowerFeature);
import { secretSpotsFeature } from './secret-spots-feature.js?v=b19b89bc'; FEATURES.push(secretSpotsFeature);
import { musicblocksFeature } from './musicblocks-feature.js?v=65f0fdd6'; FEATURES.push(musicblocksFeature);
import { shrineHintFeature } from './shrine-hint-feature.js?v=db606426'; FEATURES.push(shrineHintFeature);
import { towerRoomsFeature } from './tower-rooms-feature.js?v=c2944d2b'; FEATURES.push(towerRoomsFeature);
import { midTowerFeature } from './mid-tower-feature.js?v=57a5a079'; FEATURES.push(midTowerFeature);
import { treeDeathFeature } from './tree-death-feature.js?v=23f65ee3'; FEATURES.push(treeDeathFeature);
import { enchantedForestFeature } from './enchanted-forest-feature.js?v=908bf4f8'; FEATURES.push(enchantedForestFeature);
import { jujuBanditsFeature } from './juju-bandits-feature.js?v=eab137a7'; FEATURES.push(jujuBanditsFeature);
import { craftybotFeature } from './craftybot-feature.js?v=944d9c7b'; FEATURES.push(craftybotFeature);
import { moodDecayFeature } from './mood-decay-feature.js?v=d0a89480'; FEATURES.push(moodDecayFeature);
import { animalMoodFeature } from './animal-mood-feature.js?v=91717150'; FEATURES.push(animalMoodFeature);
import { butlerFeature } from './butler-feature.js?v=ec8f951f'; FEATURES.push(butlerFeature);
import { mailCourierFeature } from './mail-courier-feature.js?v=65347038'; FEATURES.push(mailCourierFeature);
import { pouchFeature } from './elemental-pouch-feature.js?v=08d22a41'; FEATURES.push(pouchFeature);
import { bagsFeature } from './bags-feature.js?v=cd0dcc6a'; FEATURES.push(bagsFeature);
import { hiSignsFeature } from './hi-signs-feature.js?v=076977f8'; FEATURES.push(hiSignsFeature);
import { gwendolynRoom23Feature } from './gwendolyn-room-23-feature.js?v=43d198c9'; FEATURES.push(gwendolynRoom23Feature);
import { cubimalRaceFeature } from './cubimal-race-feature.js?v=bac2c3a8'; FEATURES.push(cubimalRaceFeature);
import { symphoniousMaximusFeature } from './symphonious-maximus-feature.js?v=579d4ee3'; FEATURES.push(symphoniousMaximusFeature);
import { hiddenFloorsFeature } from './hidden-floors-feature.js?v=a3e1f338'; FEATURES.push(hiddenFloorsFeature);
// Glitch's Random Hole (items/random_hole.js): touch one and pop out of another on the same street.
import { randomHolesFeature } from './random-holes-feature.js?v=f2e4061e'; FEATURES.push(randomHolesFeature);
import { physicsChangersFeature } from './physics-changers-feature.js?v=507743ff'; FEATURES.push(physicsChangersFeature);
import { vicarsPeakFeature } from './vicars-peak-feature.js?v=6a9a4e00'; FEATURES.push(vicarsPeakFeature);
import { thornfadLettersFeature } from './thornfad-letters-feature.js?v=249398c0'; FEATURES.push(thornfadLettersFeature);
import { streetToysFeature } from './street-toys-feature.js?v=1803ee1a'; FEATURES.push(streetToysFeature);
import { koulatoJarsFeature } from './koulato-jars-feature.js?v=8492d6ad'; FEATURES.push(koulatoJarsFeature);
// #927: a street script's trade with the player (Unnu Slight's dragon eats 80 Broccoli for a Ruby).
import { streetRewardsFeature } from './street-rewards-feature.js?v=c03bcd44'; FEATURES.push(streetRewardsFeature);
import { rebuiltRoomsFeature } from './rebuilt-rooms-feature.js?v=2824e94f'; FEATURES.push(rebuiltRoomsFeature);
import { quarterFeature } from './quarter-feature.js?v=8e25bbbc'; FEATURES.push(quarterFeature);
// #1536: Housing Style Showroom sandbox (inert outside ?showroom= practice copy; before treehouse-feature for treehouseHeld).
import { housingShowroomFeature } from './housing-showroom-feature.js?v=355da14c'; FEATURES.push(housingShowroomFeature);
import { treehouseFeature } from './treehouse-feature.js?v=06c858b6'; FEATURES.push(treehouseFeature);
// Lane treehome1206: the Groddle Gazette, today's copy on one street, needed to buy a treehouse.
import { gazetteFeature } from './gazette-feature.js?v=d999790e'; FEATURES.push(gazetteFeature);
import { deadEndsFeature } from './dead-ends-feature.js?v=f6b9fa2b'; FEATURES.push(deadEndsFeature);
import { interrogationRoomFeature } from './interrogation-room-feature.js?v=94b177c9'; FEATURES.push(interrogationRoomFeature);
import { birthdayPartyFeature } from './birthday-party-feature.js?v=7f8c6684'; FEATURES.push(birthdayPartyFeature);
import { testerLabFeature } from './tester-lab-feature.js?v=79c8b1ec'; FEATURES.push(testerLabFeature);
import { hostEventFeature } from './host-event-feature.js?v=d879076a'; FEATURES.push(hostEventFeature);
import { finderFeature } from './finder-feature.js?v=e3fbcea3'; FEATURES.push(finderFeature);
import { towerFloorsFeature } from './tower-floors-feature.js?v=b9900d9b'; FEATURES.push(towerFloorsFeature);
import { subwayFeature } from './subway-feature.js?v=bab3ab5a'; FEATURES.push(subwayFeature);
import { vendorNpcsFeature } from './vendor-npcs-feature.js?v=be58d9a0'; FEATURES.push(vendorNpcsFeature);
import { powdersFeature } from './powders-feature.js?v=ff2c60a8'; FEATURES.push(powdersFeature);
import { itemVerbsFeature } from './item-verbs-feature.js?v=ebe2f61b'; FEATURES.push(itemVerbsFeature);
import { artifactsFeature } from './artifacts-feature.js?v=9a0dfcf5'; FEATURES.push(artifactsFeature);
import { doorDrinkFeature } from './door-drink-feature.js?v=190d57fc'; FEATURES.push(doorDrinkFeature);
import { buffTriggersFeature } from './buff-triggers-feature.js?v=679d0253'; FEATURES.push(buffTriggersFeature);
import { snoConesFeature } from './sno-cones-feature.js?v=6e0dd674'; FEATURES.push(snoConesFeature);
import { bureaucraticHallsFeature } from './bureaucratic-halls-feature.js?v=dda2833c'; FEATURES.push(bureaucraticHallsFeature);
import { potionsFeature } from './potions-feature.js?v=6c004e8f'; FEATURES.push(potionsFeature);
import { purpleJourneyFeature } from './purple-journey-feature.js?v=382b5f88'; FEATURES.push(purpleJourneyFeature);
import { smallItemsFeature } from './small-items-feature.js?v=bdc3fb03'; FEATURES.push(smallItemsFeature);
import { crabsFeature } from './crabs-feature.js?v=0d39b217'; FEATURES.push(crabsFeature);
// G1245 (#661, ours): the Vine Radio on a home street, its Choose music sheet and its music.
import { radioFeature } from './vine-radio-feature.js?v=dc7bb771'; FEATURES.push(radioFeature);
import { fireDragonFeature } from './fire-dragon-feature.js?v=f3878a3e'; FEATURES.push(fireDragonFeature);
import { hellBarFeature } from './hell-bar-feature.js?v=32bd3928'; FEATURES.push(hellBarFeature);
import { machineRoomsFeature } from './machine-rooms-feature.js?v=3f5b9df8'; FEATURES.push(machineRoomsFeature);
import { gardenGuanoFeature } from './garden-guano-feature.js?v=b8799f0d'; FEATURES.push(gardenGuanoFeature);
import { worldDropFeature } from './world-drop-feature.js?v=4147d317'; FEATURES.push(worldDropFeature);
import { gardenNoticesFeature } from './garden-notices-feature.js?v=379d2746'; FEATURES.push(gardenNoticesFeature);
import { soloFeatsFeature } from './solo-feats-feature.js?v=0e022773'; FEATURES.push(soloFeatsFeature);
import { slashCommandsFeature } from './slash-commands-feature.js?v=107fbbe9'; FEATURES.push(slashCommandsFeature);
import { hellTicketsFeature } from './hell-tickets-feature.js?v=f2dd6896'; FEATURES.push(hellTicketsFeature);
// Drinks on Naraka's high ledges (ours from footage, #965): a Spicy Grog in Panka Surazu, an Earthshaker in Mada Tamaha.
import { narakaDrinksFeature } from './naraka-drinks-feature.js?v=000a71f7'; FEATURES.push(narakaDrinksFeature);
import { packTreeVerbsFeature } from './pack-tree-verbs-feature.js?v=6dab0cfa'; FEATURES.push(packTreeVerbsFeature);
import { packToolVerbsFeature } from './pack-tool-verbs-feature.js?v=aa970b13'; FEATURES.push(packToolVerbsFeature);
import { streetSpiritsFeature } from './street-spirits-feature.js?v=c04c4768'; FEATURES.push(streetSpiritsFeature);
import { mapRoutesFeature } from './map-routes-feature.js?v=e4eb758a'; FEATURES.push(mapRoutesFeature);
import { swfFeature } from './swf-feature.js?v=3dd20035'; FEATURES.push(swfFeature);
import { machineArtFeature } from './machine-art-feature.js?v=ba96f38b'; FEATURES.push(machineArtFeature);
import { conversationsFeature } from './conversations-feature.js?v=ab4fea48'; FEATURES.push(conversationsFeature);
import { quoinShardsFeature } from './quoin-shards-feature.js?v=ba5a8f5e'; FEATURES.push(quoinShardsFeature);
import { helpMineFeature } from './help-mine-feature.js?v=fa627cd2'; FEATURES.push(helpMineFeature);
import { familiarDialogFeature } from './familiar-dialog-feature.js?v=12472ae5'; FEATURES.push(familiarDialogFeature);
import { spiritLonelinessFeature } from './spirit-loneliness-feature.js?v=4b974a64'; FEATURES.push(spiritLonelinessFeature);
import { funpickleFeature } from './funpickle-feature.js?v=4f63de2a'; FEATURES.push(funpickleFeature);
import { qurazyFeature } from './qurazy-feature.js?v=f7a80f7f'; FEATURES.push(qurazyFeature);
import { energyDecayFeature } from './energy-decay-feature.js?v=6c8e75f7'; FEATURES.push(energyDecayFeature);
import { partyFeature } from './party-feature.js?v=de060cbb'; FEATURES.push(partyFeature);
import { sharedQuoinsFeature } from './shared-quoins-feature.js?v=ef378bee'; FEATURES.push(sharedQuoinsFeature);
// #1710 (ours, idea I722): the Quoin Focus upgrade card: ignored kinds of quoin turn grey and stay on the street.
import { quoinFocusFeature } from './quoin-focus-feature.js?v=8844a0f0'; FEATURES.push(quoinFocusFeature);
import { tradeFeature } from './trade-feature.js?v=22fbd3cc'; FEATURES.push(tradeFeature);
import { ledgerFeature } from './ledger-feature.js?v=5f759b04'; FEATURES.push(ledgerFeature);
import { vendorFinderFeature } from './vendor-finder-feature.js?v=697cfbac'; FEATURES.push(vendorFinderFeature);
import { buddiesFeature } from './buddies-feature.js?v=dec130ed'; FEATURES.push(buddiesFeature);
import { profilesFeature } from './profiles-feature.js?v=64e7321a'; FEATURES.push(profilesFeature);
import { neighboursMpFeature } from './neighbours-mp-feature.js?v=50151d63'; FEATURES.push(neighboursMpFeature);
import { questsMpFeature } from './quests-mp-feature.js?v=b3e3512d'; FEATURES.push(questsMpFeature);
import { peatQuestMpFeature } from './peat-quest-mp-feature.js?v=27ceb968'; FEATURES.push(peatQuestMpFeature);
import { groupsFeature } from './groups-feature.js?v=411299db'; FEATURES.push(groupsFeature);
import { giftsFeature } from './gifts-feature.js?v=55987b22'; FEATURES.push(giftsFeature);
import { auctionsFeature } from './auctions-feature.js?v=79abf473'; FEATURES.push(auctionsFeature);
import { playerMailFeature } from './player-mail-feature.js?v=04954771'; FEATURES.push(playerMailFeature);
import { followMpFeature } from './follow-mp-feature.js?v=3488bfc8'; FEATURES.push(followMpFeature);
import { summonMpFeature } from './summon-mp-feature.js?v=913b0b77'; FEATURES.push(summonMpFeature);
import { greetersFeature } from './greeters-feature.js?v=e2d7db08'; FEATURES.push(greetersFeature);
import { hogHaulMpFeature } from './hog-haul-mp-feature.js?v=e1f00911'; FEATURES.push(hogHaulMpFeature);
import { dropsMpFeature } from './drops-mp-feature.js?v=043a3c97'; FEATURES.push(dropsMpFeature);
import { gravesMpFeature } from './graves-mp-feature.js?v=c18e32e1'; FEATURES.push(gravesMpFeature);
import { doorKeysFeature } from './door-keys-feature.js?v=f098b77a'; FEATURES.push(doorKeysFeature);
import { spiceStacksFeature } from './spice-stacks-feature.js?v=a8f07cc9'; FEATURES.push(spiceStacksFeature);
import { boardsMpFeature } from './boards-mp-feature.js?v=f26deb49'; FEATURES.push(boardsMpFeature);
import { bugReportFeature } from './bug-report-feature.js?v=4134052e'; FEATURES.push(bugReportFeature);
import { playerVerbsMpFeature } from './player-verbs-mp-feature.js?v=ddaa944f'; FEATURES.push(playerVerbsMpFeature);
import { snapsFeature } from './snaps-feature.js?v=f165c553'; FEATURES.push(snapsFeature);
import { homeStreetMpFeature } from './home-street-mp-feature.js?v=24373b99'; FEATURES.push(homeStreetMpFeature);
import { homePoolMpFeature } from './home-pool-mp-feature.js?v=eda3419c'; FEATURES.push(homePoolMpFeature);
import { yardVerbsMpFeature } from './yard-verbs-mp-feature.js?v=cfd2c285'; FEATURES.push(yardVerbsMpFeature);
import { homeMachinesFeature } from './home-machines-feature.js?v=aec260af'; FEATURES.push(homeMachinesFeature);
import { homeStorageFeature } from './home-storage-feature.js?v=f6b496e5'; FEATURES.push(homeStorageFeature);
// Austin 2026-12-19 (Explainer dec-19-quests-for-finished-features call 3): the Magic Rock's Make It Yours quest.
import { makeItYoursFeature } from './make-it-yours-feature.js?v=9339bf85'; FEATURES.push(makeItYoursFeature);
// Austin 2026-12-19 (Explainer dec-19-quests-for-finished-features call 1): the Magic Rock's Finding Your Way quest.
import { findingYourWayFeature } from './finding-your-way-feature.js?v=f76fe542'; FEATURES.push(findingYourWayFeature);
// Ours (ideas I353, I241): sit, lie down and nap on home furniture.
// Ours (I345): one search over the pack, its bags and everything kept at home.
import { itemFinderFeature } from './item-finder-feature.js?v=9cc22be1'; FEATURES.push(itemFinderFeature);
import { seatsFeature } from './seats-feature.js?v=0bd15da2'; FEATURES.push(seatsFeature);
import { codeModeFeature } from './code-mode-feature.js?v=23acf0cc'; FEATURES.push(codeModeFeature);
import { snapFrameFeature } from './snap-frame-feature.js?v=ffa0dbae'; FEATURES.push(snapFrameFeature);
import { trophyInfoFeature } from './trophy-info-feature.js?v=fa80023b'; FEATURES.push(trophyInfoFeature);
import { homeLiveFeature } from './home-live-feature.js?v=8c853454'; FEATURES.push(homeLiveFeature);
import { findSellersFeature } from './find-sellers-feature.js?v=105a0d9b'; FEATURES.push(findSellersFeature);
import { questVerbsFeature } from './quest-verbs-feature.js?v=2e632004'; FEATURES.push(questVerbsFeature);
import { itemVerbsMoreFeature } from './item-verbs-more-feature.js?v=ecdb0afc'; FEATURES.push(itemVerbsMoreFeature);
import { yourLooksFeature } from './your-looks-feature.js?v=666fd369'; FEATURES.push(yourLooksFeature);
import { clothingSetsFeature } from './clothing-sets-feature.js?v=8b7902c3'; FEATURES.push(clothingSetsFeature);
import { questPinsFeature } from './quest-pins-feature.js?v=0e07d9a1'; FEATURES.push(questPinsFeature);
// Settings that follow the character (Austin 2026-12-19): Settings' switches, Decorate's grid, list sorts.
import { syncedPrefsFeature } from '../synced-prefs.js?v=c66647fb'; FEATURES.push(syncedPrefsFeature);
import { zoneEffectsFeature } from './zone-effects-feature.js?v=a3c72061'; FEATURES.push(zoneEffectsFeature);
import { mapCreaturesFeature } from './map-creatures-feature.js?v=543c90eb'; FEATURES.push(mapCreaturesFeature);
import { mapGadgetsFeature } from './map-gadgets-feature.js?v=8d0336e5'; FEATURES.push(mapGadgetsFeature);
import { updateReadyFeature } from './update-ready-feature.js?v=71c75ecb'; FEATURES.push(updateReadyFeature);
import { butlerImFeature } from './butler-im-feature.js?v=0040d064'; FEATURES.push(butlerImFeature);
import { playerImFeature } from './player-im-feature.js?v=8bcdfa09'; FEATURES.push(playerImFeature);
import { chatReactionsFeature } from './chat-reactions-feature.js?v=e80233f8'; FEATURES.push(chatReactionsFeature);
import { chatThreadsFeature } from './chat-threads-feature.js?v=1149b2b6'; FEATURES.push(chatThreadsFeature);
import { presenceMpFeature } from './presence-mp-feature.js?v=77496bc4'; FEATURES.push(presenceMpFeature);
import { communityMpFeature } from './community-mp-feature.js?v=fe408760'; FEATURES.push(communityMpFeature);
import { questPlateFeature } from './quest-plate-feature.js?v=8082b7d5'; FEATURES.push(questPlateFeature);
import { aggressiveHoeingFeature } from './aggressive-hoeing-feature.js?v=ff2e43e7'; FEATURES.push(aggressiveHoeingFeature);
import { partyScrapingFeature } from './party-scraping-feature.js?v=bbdb1463'; FEATURES.push(partyScrapingFeature);
import { gardenGnomeFeature } from './garden-gnome-feature.js?v=508e3721'; FEATURES.push(gardenGnomeFeature);
// The staff pet cat (ours, Austin 2026-12-06): an administrator's Heli Kitty on their home street, online only.
import { petCatFeature } from './pet-cat-feature.js?v=d006e87f'; FEATURES.push(petCatFeature);
import { collectionTrophiesFeature } from './collection-trophies-feature.js?v=445770af'; FEATURES.push(collectionTrophiesFeature);
import { recipeMemoryFeature } from './recipe-memory-feature.js?v=222f8a90'; FEATURES.push(recipeMemoryFeature);
import { compoundDiscoveryFeature } from './compound-discovery-feature.js?v=12754afc'; FEATURES.push(compoundDiscoveryFeature);
import { sharedGardensFeature } from './shared-gardens-feature.js?v=5dddfdfb'; FEATURES.push(sharedGardensFeature);
import { sharedPatchesFeature } from './shared-patches-feature.js?v=3a708ed9'; FEATURES.push(sharedPatchesFeature);
import { cubimalBattleFeature } from './cubimal-battle-feature.js?v=010ab535'; FEATURES.push(cubimalBattleFeature);
import { chatPurgeFeature } from './chat-purge-feature.js?v=cb6c250d'; FEATURES.push(chatPurgeFeature);
import { streetFixesFeature } from './street-fixes-feature.js?v=af2e1219'; FEATURES.push(streetFixesFeature);
// Lane apttower (Austin 2026-12-12, ours): a restored apartment tower's street and lobby (its street project is street-jobs').
import { apartmentTowerRestoreFeature } from './apartment-tower-restore-feature.js?v=45b48730'; FEATURES.push(apartmentTowerRestoreFeature);
// Lane upkeep (js/upkeep.js): the running cleanup's dirt, laid after the tower look above has put the tower in place.
import { upkeepFeature } from './upkeep-feature.js?v=9abe30b6'; FEATURES.push(upkeepFeature);
import { skillBubblesFeature } from './skill-bubbles-feature.js?v=572b3cf6'; FEATURES.push(skillBubblesFeature);
// G947 (M3): crews on a home street (help mine, help dig); answers help-mine-feature's queries there.
import { homeCrewMpFeature } from './home-crew-mp-feature.js?v=41ca181d'; FEATURES.push(homeCrewMpFeature);
// TODAYCARD: the start card's Today panel and nudge for a returning player (asks solo-feats for startCardFeat).
import { startTodayFeature } from './start-today-feature.js?v=b6de9085'; FEATURES.push(startTodayFeature);
// G1312: a finished Group Hall's street, members only, entered from its lot (street-jobs-feature).
import { groupHallStreetFeature } from './group-hall-street-feature.js?v=2b741f04'; FEATURES.push(groupHallStreetFeature);
// Austin 2026-12-02: the hall work stays off for players until released (js/group-hall-lot.js HALL_FEATURES).
import { hallGatedFeature } from '../group-hall-lot.js?v=69600f67';
// Lane hallsocial1203: a group hall's room to decorate together, its cabinet, its members' shop, the open house and Go to my hall (ours).
import { groupHallSocialFeature } from './group-hall-social-feature.js?v=9b67c654'; FEATURES.push(hallGatedFeature(groupHallSocialFeature));
// Lane hallbooks1203 (ours): Books bound from notes, and a Group Hall's Bookcase and charter wall.
import { hallBooksFeature } from './hall-books-feature.js?v=234d7c81'; FEATURES.push(hallGatedFeature(hallBooksFeature));
// Lane library408 (ours, I408): a Group Hall's Library: its Annex (or build stage) on the hall street and its reading room's bays.
import { hallLibraryFeature } from './hall-library-feature.js?v=b81ba61c'; FEATURES.push(hallGatedFeature(hallLibraryFeature));
// Lane hallgoals (ours): a group hall's weekly Giant's Request board and its mystery seed (off unless the goals are on too).
import { hallGoalsFeature } from './hall-goals-feature.js?v=afd95c63'; FEATURES.push(hallGatedFeature(hallGoalsFeature));
// Austin 2026-12-19 (Explainer dec-19-quests-for-finished-features call 2): the Magic Rock's Group Hall tour.
import { hallTourFeature } from './hall-tour-feature.js?v=0031a6aa'; FEATURES.push(hallGatedFeature(hallTourFeature));
// Lane hallident (ours): a group's bank and vault, the hall's shared hopper, the crest and the ID card (stage 3, off by default).
import { hallExtrasFeature } from './hall-extras-feature.js?v=956b35f4'; FEATURES.push(hallGatedFeature(hallExtrasFeature));
// Lane hallshrine (stage 2A, ours): a group hall's shrine to the Giant its members vote for, group favor and its perks.
import { groupHallShrineFeature } from './group-hall-shrine-feature.js?v=c2860569'; FEATURES.push(hallGatedFeature(groupHallShrineFeature));
// Community maps (phase A): a player's own map plays sealed (its own streets only), no quests, no Rook.
import { communityMapFeature } from './community-map-feature.js?v=10cb10dc'; FEATURES.push(communityMapFeature);
// COMMUNITY MAPS: a map's entrance on a street of Ur, and the way out on the map (js/map-gates.js).
import { mapGateFeature } from './map-gate-feature.js?v=990a4465'; FEATURES.push(mapGateFeature);
// G683: the Moving Box (ready: nothing packs one yet), shown and unpacked in your house.
import { movingBoxFeature } from './moving-box-feature.js?v=0a84dd82'; FEATURES.push(movingBoxFeature);
// Links to items and places in chat (Create Link for Chat: the pack card, the Map's street menu).
import { chatGameLinksFeature } from './chat-game-links-feature.js?v=c95290a0'; FEATURES.push(chatGameLinksFeature);
// Snap cards in chat (ours, Austin 2026-12-13): a click on one opens the Snap over the game (js/snap-links.js).
import { chatSnapsFeature } from './chat-snaps-feature.js?v=24a87818'; FEATURES.push(chatSnapsFeature);
// The Giant's Gut lets you out with a BURP (location.js 289-299).
import { gutBurpFeature } from './gut-burp-feature.js?v=b1c2944a'; FEATURES.push(gutBurpFeature);
// The New Day screen's look back at yesterday (inc_daily_history.js): the day's record, kept in the save.
import { dailyHistoryFeature } from './daily-history-feature.js?v=920b8881'; FEATURES.push(dailyHistoryFeature);
// Tend-verb bubbles (AIVManager.as): Feed, Pet, Water... over the animal or tree the mouse is on.
import { tendBubblesFeature } from './tend-bubbles-feature.js?v=b587dc12'; FEATURES.push(tendBubblesFeature);
// #854: Jump off the balcony of an apartment, onto its tower's street (ours).
import { balconyJumpFeature } from './balcony-jump-feature.js?v=2c12e2a1'; FEATURES.push(balconyJumpFeature);
// R64: Glitch's pickup rules for notes on a greeting street, the Cup of Water, the Faded Heart and the Conch.
import { groundRulesFeature } from './ground-rules-feature.js?v=e86688c6'; FEATURES.push(groundRulesFeature);
// #861: "You discover a useful new item!": the first of a class in the pack (items_added 602-629).
import { itemDiscoveryFeature } from './item-discovery-feature.js?v=69fd9577'; FEATURES.push(itemDiscoveryFeature);
// I378 (#1043): released animals on the Quarter's lot blocks, the same for everyone online (realtime server home_pets.go).
import { quarterPetsMpFeature } from './quarter-pets-mp-feature.js?v=95f0dba5'; FEATURES.push(quarterPetsMpFeature);
// #1257: Glitchmas Crackers pulled between players online, settled by the realtime server (cracker.go).
import { crackerMpFeature } from './cracker-mp-feature.js?v=9c162cf4'; FEATURES.push(crackerMpFeature);
// The screen rooks of a Rook attack: rooks scratch and peck the screen, the damage heals (RookManager.as; asks rook-attack for rookScreenState).
import { rookScratchFeature } from './rook-scratch-feature.js?v=bb2f6a5a'; FEATURES.push(rookScratchFeature);
import { chickenScareFeature } from './chicken-scare-feature.js?v=6bdafef8'; FEATURES.push(chickenScareFeature);
import { gameTeleporterFeature } from './game-teleporter-feature.js?v=55d4e309'; FEATURES.push(gameTeleporterFeature);
import { levelUpMpFeature } from './level-up-mp-feature.js?v=22659e6d'; FEATURES.push(levelUpMpFeature);
// G982 Pot Luck Day, part A: the chicken costumes (after seasons-feature, whose seasonOn it asks).
import { potLuckFeature } from './pot-luck-feature.js?v=bf6b811a'; FEATURES.push(potLuckFeature);
import { potLuckFeastFeature } from './pot-luck-feast-feature.js?v=160e2a56'; FEATURES.push(potLuckFeastFeature);
// G1009 Thanksgiving Day's feast: eat-in-place piles of the week's table food (asks pot-luck-feast for its counts).
import { feastDayFeature } from './feast-day-feature.js?v=c9ae1532'; FEATURES.push(feastDayFeature);
// G1375 Light the Glitchmas Tree: the town tree project on Groddle Forest Junction (runs through street-jobs' projectApi).
import { glitchmasTreeFeature } from './glitchmas-tree-feature.js?v=83375c9b'; FEATURES.push(glitchmasTreeFeature);
// G1375 slice 2: the Glitchmas Tree keepsake in a home (Light up / Lights out, its lights over the night).
import { glitchmasKeepsakeFeature } from './glitchmas-keepsake-feature.js?v=2e067b7c'; FEATURES.push(glitchmasKeepsakeFeature);
// #1173 (ours): Light the fire / Put out the fire on a Fireplace in your own home (js/home-fireplace.js).
import { fireplaceFeature } from './fireplace-feature.js?v=37ac2f6e'; FEATURES.push(fireplaceFeature);
import { calendarFeature } from './calendar-feature.js?v=51e10217'; FEATURES.push(calendarFeature);
// G1195 Happy New Ur: the countdown at the Groddle midnights of December 31, the show and the party street.
import { newUrFeature } from './new-ur-feature.js?v=51d2e6c7'; FEATURES.push(newUrFeature);
import { newUrPartyFeature } from './new-ur-party-feature.js?v=1c29c0d9'; FEATURES.push(newUrPartyFeature);
// Meteor showers and lone shooting stars in the night sky (ours): started from the console, synced by the server.
import { meteorShowerFeature } from './meteor-shower-feature.js?v=2048f3f1'; FEATURES.push(meteorShowerFeature);
import { rooftopFeature } from './rooftop-feature.js?v=55e73c74'; FEATURES.push(rooftopFeature);
// SKY ORB (ours, Austin 2026-12-12): a sun and moon crossing the sky with the clock, for everyone (Settings turns it off).
import { skyOrbFeature } from './sky-orb-feature.js?v=fb6d7403'; FEATURES.push(skyOrbFeature);
// #949: the Extremely Rare Items Vendor on Haqiq Cedony at night (ours): solo by the clock, online the server's word.
import { rareVendorFeature } from './rare-vendor-feature.js?v=022b8f66'; FEATURES.push(rareVendorFeature);
// Austin 2026-12-09: the rare vendor's counted rows (99 Imitation Grichmas Yetis): solo per save, online the world's.
import { rareStockFeature } from './rare-stock-feature.js?v=96d25807'; FEATURES.push(rareStockFeature);
// Lane climblab (ours): the climb lab's wall, rope and panel, only on the lab street (?climblab=).
import { climbLabFeature } from './climb-lab-feature.js?v=94c10ddc'; FEATURES.push(climbLabFeature);
import { streetObjectsFeature } from './street-objects-feature.js?v=733c3b4c'; FEATURES.push(streetObjectsFeature);
import { realtimeFeature } from './realtime-feature.js?v=6cb31b05'; FEATURES.push(realtimeFeature);
import { accountBackupFeature } from './account-backup-feature.js?v=bff771aa'; FEATURES.push(accountBackupFeature);
