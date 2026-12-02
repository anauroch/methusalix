// Fictional sample content for the Methusalix mockup. Nothing here is real.

export type Status = "queued" | "sent" | "delivered" | "read";
export type Msg = { me?: boolean; text?: string; time?: string; st?: Status; from?: string; sys?: string };
export type Reply = string | { from: string; text: string };
export type Chat = {
  name: string;
  ini: string;
  col: string;
  unread: number;
  msgs: Msg[];
  rep: Reply[];
  typing?: boolean;
  busy?: boolean;
  ri?: number;
};
export type CallLog = { c: number; kind: "Voice" | "Video"; dir: "Outgoing" | "Incoming" | "Missed"; dur: string; when: string };

const mk = (me: boolean, text: string, time: string, st?: Status): Msg => ({ me, text, time, st });

export function sampleChats(): Chat[] {
  return [
    {
      name: "Aino Virtanen", ini: "AV", col: "#5b8cff", unread: 1,
      msgs: [
        { sys: "Keys verified in person · 14 Nov" },
        mk(false, "Did the repair parts arrive?", "08:41"),
        mk(true, "Yes. Swapped the battery in four minutes, no glue anywhere.", "08:44", "read"),
        mk(false, "Told you. Call later about the workshop?", "09:02"),
      ],
      rep: ["Works for me. Video at three?", "Good. Send me a photo of the open back.", "On the train, coverage is bad. The store node will catch me up.", "Agreed."],
    },
    {
      name: "Ops team", ini: "OT", col: "#8f7bff", unread: 0,
      msgs: [
        { sys: "Group of 4 · all keys verified" },
        { me: false, from: "Lena", text: "Store node retention is now 30 days.", time: "Tue" },
        { me: false, from: "Mikko", text: "Relay config merged. Peer count should climb tonight.", time: "Tue" },
      ],
      rep: [{ from: "Lena", text: "Seen. I will test light push from the train." }, { from: "Mikko", text: "Noted, adding it to the runbook." }],
    },
    {
      name: "Mikko Laine", ini: "ML", col: "#e0795b", unread: 0,
      msgs: [mk(false, "Pushing the relay config tonight.", "Yesterday"), mk(true, "Ping me when it is live, I want to watch the peer count.", "Yesterday", "read")],
      rep: ["Live now. 14 peers from here.", "Rolling back one node, give me ten minutes."],
    },
    {
      name: "Lena Koski", ini: "LK", col: "#3fb6a8", unread: 0,
      msgs: [mk(false, "What screwdriver does the back cover take?", "Mon"), mk(true, "T5 star bit. Two screws on the top panel, six on the bottom.", "Mon", "read")],
      rep: ["Perfect, ordering one.", "Thanks!"],
    },
    {
      name: "Notes to self", ini: "NS", col: "#7d8592", unread: 0,
      msgs: [mk(true, "Spare battery module before the trip", "Sun", "sent")],
      rep: [],
    },
  ];
}

export function sampleCalls(): CallLog[] {
  return [
    { c: 0, kind: "Video", dir: "Outgoing", dur: "4:12", when: "Yesterday" },
    { c: 2, kind: "Voice", dir: "Missed", dur: "", when: "Mon" },
    { c: 3, kind: "Voice", dir: "Incoming", dur: "0:58", when: "Sun" },
  ];
}
