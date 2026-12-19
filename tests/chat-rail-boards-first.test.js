/**
 * /chat/'s rail: the boards come right after the game's channels, above groups, IMs and the Mailbox (Austin
 * 2026-12-19, Explainer dec-19-afternoon-check call 12: a player in Global had only just found the boards
 * below the IM list). Signed out, the boards are still the rail's first section.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { sitePath } from '../tools/repos.mjs';

const file = sitePath('src', 'CommunityPages.php');

describe('chat rail: boards first', { skip: existsSync(file) ? false : 'needs the site repo beside the game' }, () => {
  const src = readFileSync(file, 'utf8');
  const shell = src.slice(src.indexOf('private function shell('), src.indexOf('private function groupsRail('));

  it('builds the boards before the rail and adds them right after the channels', () => {
    const built = shell.indexOf("$boardsRail = '<section class=\"cx-sec\" aria-labelledby=\"cx-sec-boards\">");
    const channels = shell.indexOf('id="cx-sec-channels"');
    const boards = shell.indexOf('$rail .= $boardsRail;');
    const groups = shell.indexOf('$rail .= $this->groupsRail(');
    const chats = shell.indexOf('id="cx-sec-chats"');
    const mail = shell.indexOf('MailPages::railSection(');
    assert.ok(built > 0 && built < channels, 'the boards section is built first');
    assert.ok(channels < boards && boards < groups && groups < chats && chats < mail, 'channels, boards, groups, chats, mailbox');
  });

  it('a visitor still gets the boards', () => {
    assert.match(shell, /if \(!\$signed\) \{\s*\$rail \.= \$boardsRail;\s*\}/);
    assert.equal(shell.split('$rail .= $boardsRail;').length - 1, 2, 'once for players, once for visitors');
  });
});
