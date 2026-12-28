import { useEffect, useState } from 'react';
import { BOT_LEVELS, knifeById, SEAT_NAMES, type BotLevel, type GameState, type PlayerId, type TableView } from '@pocketknives/core';
import { levelOf, withKnife, withName } from '../../profile/profile.js';
import type { ProfileState } from '../../profile/useProfile.js';
import type { RoomSession } from '../../session/session.js';
import type { MatchShape } from '../../match/matchPlan.js';
import { roomLinkFor } from '../../session/roomLink.js';
import { KnifeRack } from '../parts/KnifeRack.js';
import { NameField } from '../parts/NameField.js';
import { Sheet } from '../parts/Sheet.js';
import { colorOf } from '../theme.js';
import { BOT_LEVEL_NAMES } from './MatchSetup.js';
import { ShapeChoices } from './ShapeChoices.js';

/** The way to get someone else here: the phone's own share sheet where there is one, or the link on the clipboard. */
const Invite = ({ code }: { code: string }) => {
  const [said, setSaid] = useState<string | null>(null);
  const link = roomLinkFor(window.location.href, code);
  const invite = async () => {
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) return await navigator.share({ title: 'Pocket Knives', url: link });
      await navigator.clipboard.writeText(link);
      setSaid('Link copied');
    } catch {
      // Sharing called off, or a page not allowed the clipboard: the link is on screen to copy by hand.
      setSaid(null);
    }
  };
  return (
    <div className="invite">
      <button type="button" className="primary" onClick={() => void invite()}>
        {said ?? 'Invite friends'}
      </button>
      <input readOnly value={link} aria-label="Room link" onFocus={(event) => event.target.select()} />
    </div>
  );
};

/** One seat at the table: whoever is in it, or a way to fill it. */
const Seat = ({
  playerId,
  state,
  table,
  you,
  name,
  hosting,
  onRename,
  onBot,
}: {
  playerId: PlayerId;
  state: GameState;
  table: TableView;
  you: boolean;
  /** This device's own name, if it has one yet. */
  name: string;
  hosting: boolean;
  onRename: (name: string) => void;
  onBot: (level: BotLevel | null) => void;
}) => {
  const by = table.seats.find((seat) => seat.playerId === playerId)?.by;
  const player = state.players[playerId];
  const bot = table.bots[playerId];
  return (
    <li className={by ? 'seat' : 'seat free'} style={{ '--seat': colorOf(playerId) } as React.CSSProperties}>
      <span className="seat-swatch" />
      <span className="seat-who">
        {!by ? 'Free seat' : you ? <NameField name={name} onRename={onRename} /> : player?.name}
        <small>
          {by === 'bot' && bot
            ? `Bot · ${BOT_LEVEL_NAMES[bot].about.toLowerCase()}`
            : by === 'away'
              ? 'Lost the connection'
              : by
                ? `Level ${player?.level ?? 1} · ${knifeById(player?.knifeId ?? 'thrower').name}${table.host === playerId ? ' · Host' : ''}`
                : 'Open to whoever has the link'}
        </small>
      </span>
      {hosting && !by && (
        <span className="seat-bots">
          {BOT_LEVELS.map((level) => (
            <button key={level} type="button" onClick={() => onBot(level)} aria-label={`Add a bot: ${BOT_LEVEL_NAMES[level].name}`}>
              {level}
            </button>
          ))}
        </span>
      )}
      {hosting && by === 'bot' && (
        <button type="button" className="quiet" onClick={() => onBot(null)}>
          Send away
        </button>
      )}
    </li>
  );
};

/** A room while it gathers: who is here, how to get more, and — for the host — the start. */
export const RoomTable = ({
  code,
  session,
  state,
  table,
  profile: { profile, change },
  shape,
  onShape,
  onBack,
}: {
  code: string;
  session: RoomSession;
  state: GameState;
  table: TableView;
  profile: ProfileState;
  /** What the host has set the next match to. */
  shape: MatchShape;
  onShape: (changed: Partial<MatchShape>) => void;
  onBack: () => void;
}) => {
  const you = session.controls()[0] ?? null;
  const { level } = levelOf(profile);
  const hosting = session.isHost();

  // Everyone at the table is told who this is, and again whenever that changes.
  useEffect(() => {
    if (!you) return;
    session.send({ type: 'introduce', playerId: you, name: profile.name || you, level });
    session.send({ type: 'chooseKnife', playerId: you, knifeId: profile.knifeId });
  }, [session, you, profile.name, profile.knifeId, level]);

  const seated = table.seats.map((seat) => seat.playerId);
  const hostName = table.host ? (state.players[table.host]?.name ?? table.host) : 'the host';
  return (
    <Sheet
      title={`Room ${code}`}
      onBack={onBack}
      back="Leave"
      foot={
        hosting ? (
          <button type="button" className="primary" disabled={seated.length < 2} onClick={() => session.send({ type: 'newMatch', players: seated, ...shape })}>
            {seated.length < 2 ? 'Two or more to start' : 'Start the match'}
          </button>
        ) : (
          <p className="waiting">{you ? `${hostName} starts the match` : 'Every seat is taken. You are watching.'}</p>
        )
      }
    >
      <Invite code={code} />
      <ul className="seats">
        {SEAT_NAMES.map((playerId) => (
          <Seat
            key={playerId}
            playerId={playerId}
            state={state}
            table={table}
            you={playerId === you}
            name={profile.name}
            hosting={hosting}
            onRename={(name) => change((before) => withName(before, name))}
            onBot={(botLevel) => session.seatBot(playerId, botLevel)}
          />
        ))}
      </ul>
      {hosting && <ShapeChoices shape={shape} onShape={onShape} />}
      {you && (
        <div>
          <h3>Your knife</h3>
          <KnifeRack chosen={profile.knifeId} level={level} onChoose={(id) => change((before) => withKnife(before, id))} />
        </div>
      )}
    </Sheet>
  );
};
