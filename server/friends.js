// In-game Friends graph: friend requests, accept/decline, remove, and cheer cooldowns.
// Keyed by normalized lowercase username; display names are preserved when available.

const norm = (u) => String(u || '').trim().toLowerCase();

export function createFriendsStore() {
  const friends = new Map();  // key -> Set<key>
  const incoming = new Map(); // targetKey -> Set<fromKey>
  const names = new Map();    // key -> display username

  const setOf = (map, k) => {
    let s = map.get(k);
    if (!s) { s = new Set(); map.set(k, s); }
    return s;
  };
  const remember = (u) => {
    const clean = String(u || '').trim();
    const k = clean.toLowerCase();
    if (k && clean) names.set(k, clean);
    return k;
  };
  const display = (k) => names.get(k) || k;

  function areFriends(a, b) {
    const ka = norm(a);
    const kb = norm(b);
    return Boolean(ka && kb && friends.get(ka)?.has(kb));
  }

  function sendRequest(fromUser, toUser) {
    const ka = remember(fromUser);
    const kb = remember(toUser);
    if (!ka || !kb) return { ok: false, status: 400, error: 'Enter a Hero name.' };
    if (ka === kb) return { ok: false, status: 400, error: 'You cannot add yourself.' };
    if (areFriends(ka, kb)) return { ok: false, status: 409, error: 'You are already friends.' };

    // If they already sent us a request, accept immediately!
    if (incoming.get(ka)?.has(kb)) {
      incoming.get(ka).delete(kb);
      setOf(friends, ka).add(kb);
      setOf(friends, kb).add(ka);
      return { ok: true, status: 'accepted', username: display(kb) };
    }

    if (incoming.get(kb)?.has(ka)) {
      return { ok: false, status: 409, error: 'Friend request already sent.' };
    }

    setOf(incoming, kb).add(ka);
    return { ok: true, status: 'pending', username: display(kb) };
  }

  function acceptRequest(user, fromUser) {
    const ku = remember(user);
    const kf = remember(fromUser);
    if (!incoming.get(ku)?.has(kf)) {
      return { ok: false, status: 404, error: 'No pending request from that Hero.' };
    }
    incoming.get(ku).delete(kf);
    setOf(friends, ku).add(kf);
    setOf(friends, kf).add(ku);
    return { ok: true, username: display(kf) };
  }

  function declineRequest(user, fromUser) {
    const ku = norm(user);
    const kf = norm(fromUser);
    if (!incoming.get(ku)?.delete(kf)) {
      return { ok: false, status: 404, error: 'No pending request from that Hero.' };
    }
    return { ok: true };
  }

  function removeFriend(user, otherUser) {
    const ku = norm(user);
    const ko = norm(otherUser);
    const removed = Boolean(friends.get(ku)?.delete(ko));
    friends.get(ko)?.delete(ku);
    incoming.get(ku)?.delete(ko);
    incoming.get(ko)?.delete(ku);
    return { ok: removed };
  }

  function list(user) {
    const ku = remember(user);
    const f = [...(friends.get(ku) || [])].map(display);
    const inc = [...(incoming.get(ku) || [])].map(display);
    const out = [];
    for (const [target, senders] of incoming.entries()) {
      if (senders.has(ku)) out.push(display(target));
    }
    return { friends: f, incoming: inc, outgoing: out };
  }

  return { sendRequest, acceptRequest, declineRequest, removeFriend, areFriends, list };
}
