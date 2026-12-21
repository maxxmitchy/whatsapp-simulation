import type { PrankBeat, PrankReelProject } from './prankTypes';
import { DEFAULT_PRANK_REALISM } from './prankTypes';

type Story = {
  id: string; title: string; hook: string; prompt: string; contact: string; mood: PrankReelProject['audio']['musicMood'];
  chats?: Array<{ id: string; contact: PrankReelProject['contact'] }>;
  messages: Array<{ from: 'me' | 'them'; text: string; pause?: number; sfx?: PrankBeat['sfx']; photo?: number; chatId?: string }>;
  photoLabels: string[]; photoPrompts: string[];
};

const stories: Story[] = [
  {
    id:'last-message', title:'The Last Message', hook:'I found out my boyfriend has an IDENTICAL TWIN… and both of them were dating us 😳', prompt:'A clear relationship mystery told through a chat. Jay sends his girlfriend a strange message asking her to pretend they broke up. An unknown woman named Maya contacts her and explains she has also been dating Jay for six months. They compare dates and photos, discover Jay has an identical twin named Jordan, and realise the brothers have been switching places and lying to both women. The women arrange a confrontation with both brothers. Make every relationship and reveal explicit to the viewer.', contact:'Jay', mood:'tension-riser',
    chats:[{id:'maya',contact:{name:'Maya',subtitle:'iMessage',avatarInitials:'M',avatarColor:'#A45BC7',startTime:'11:57',threadTimestamp:'Today 11:57 PM'}}],
    photoLabels:['Jay’s suspicious message','The identical brothers','The two women compare proof','Both brothers are exposed'], photoPrompts:['A young Black woman with long neat braids, gold hoop earrings and a pink sweatshirt sitting in a warm bedroom, shocked while reading a message on her smartphone, cinematic realistic photography','Two nearly identical young Black twin brothers in their mid twenties standing side by side outdoors, one in a black hoodie and one in a cream polo, clearly recognizable as twins, cinematic realistic photography','Two young Black women sitting close together comparing evid
…[1 chars truncated — re-run with head/grep/tail for full output]…
them',text:'uncle has apparently bought matching shirts for the surprise.'},
      {from:'me',text:'WHAT SURPRISE'},
      {from:'them',text:'aunty says she has already invited the pastor.',photo:1},
      {from:'me',text:'please cancel the pastor 😭'},
      {from:'them',text:'mum says she already knew about saturday. she was waiting for you to tell her.'},
      {from:'me',text:'you knew??'},
      {from:'them',text:'Mum: yes. i saw the venue booking on your laptop.'},
      {from:'me',text:'so why is everyone panicking'},
      {from:'them',text:'grandma just reminded everyone that saturday is her wedding anniversary—and nobody remembered.',photo:2,sfx:'vine-boom'},
      {from:'me',text:'grandma you are married 54 years. we remember!'},
      {from:'them',text:'grandma has booked the hall herself. she wants the whole family there to renew her vows.',photo:3,sfx:'dramatic-hit'},
    ]
  },
  {
    id:'suddenly-famous',title:'My Friend Is Suddenly Famous',hook:'my friend went viral for something he DIDNT DO 😭',prompt:'A friend is mistaken for a viral celebrity after appearing in the background of a clip. The group exploits the misunderstanding until the actual celebrity joins the chat with a request.',contact:'Kola',mood:'sneaky-comedy',
    photoLabels:['The viral street clip','The mistaken identity','The unexpected fan queue','The real Chef Supreme'],photoPrompts:['A candid smartphone photo at a busy Lagos street food stall: an ordinary young Black man in a plain shirt is accidentally visible in the background while a dramatic plantain flip happens in the foreground, lively realistic street scene','A close-up photo of a smartphone showing a paused viral food video with an ordinary man visible in the background and a flood of blurred comments, all text unreadable and no platform logos','A small group of excited young adults asking a bewildered Black man for selfies outside a modest plantain stand, he looks confused and holds a takeaway bag, candid realistic photo','A stylish professional Black male chef in a clean dark apron standing beside the confused lookalike at the same food stall, both smiling awkwardly, realistic candid photography'],
    messages:[
      {from:'them',text:'bro why are strangers calling me chef supreme'},
      {from:'me',text:'because you look like the guy from that viral video'},
      {from:'them',text:'i was buying plantain. thats all.',photo:0},
      {from:'me',text:'you have 2 million views'},
      {from:'them',text:'WHY IS MY FACE ON A RESTAURANT MENU'},
      {from:'me',text:'the comments say you invented jollof'},
      {from:'them',text:'i burn noodles.'},
      {from:'me',text:'people are outside your shop asking for selfies',photo:2,sfx:'vine-boom'},
      {from:'them',text:'I DONT OWN A SHOP'},
      {from:'me',text:'someone made you a verified page'},
      {from:'them',text:'take it down immediately'},
      {from:'me',text:'too late. a brand wants you at an event'},
      {from:'them',text:'tell them im not coming'},
      {from:'them',text:'Unknown: Hello. I am the actual Chef Supreme. Can we talk?',photo:3},
      {from:'me',text:'oh this just got serious'},
      {from:'them',text:'Actual chef: i saw your plantain technique. can you teach me?',sfx:'dramatic-hit'},
    ]
  },
  {
    id:'wedding-mixup',title:'The Wedding Invitation Mix-up',hook:'i arrived at the wedding. apparently it wasnt THAT wedding.',prompt:'A guest arrives at the wrong wedding because two venues share a similar name. They try to blend in, get mistaken for an important guest and are asked to give a speech.',contact:'Bride',mood:'chaotic-orchestra',
    photoLabels:['The invitation mix-up','The unfamiliar wedding hall','Mistaken for the godfather','The unexpected speech'],photoPrompts:['A realistic close-up phone photo of two elegant wedding invitations on a car passenger seat, similar venue names visible only as blurred unreadable print, warm daylight','A candid wide phone photo of an elegant Nigerian wedding reception hall with cream and gold decor, guests seated and a flower-lined aisle, no readable signage','A confused young Black male guest in a smart navy suit being warmly greeted by an older wedding host who mistakes him for an important family member, candid realistic moment','A nervous young Black man in a navy suit holding a microphone at the front of a wedding reception, surprised guests watching, realistic smartphone photography'],
    messages:[
      {from:'me',text:'im here. this wedding is HUGE'},
      {from:'them',text:'send a picture of the hall'},
      {from:'me',text:'why are there two bridesmaids named Ada?',photo:0},
      {from:'them',text:'wait. what venue are you at?'},
      {from:'me',text:'Royal Palm Gardens'},
      {from:'them',text:'OUR INVITE SAYS ROYAL PALMS HOTEL'},
      {from:'me',text:'…'},
      {from:'them',text:'YOU ARE AT THE WRONG WEDDING'},
      {from:'me',text:'they already gave me a seat at the front',photo:1},
      {from:'them',text:'LEAVE QUIETLY'},
      {from:'me',text:'the groom just called me uncle'},
      {from:'them',text:'WHY WOULD HE CALL YOU UNCLE'},
      {from:'me',text:'they think im the bride’s godfather',photo:2,sfx:'vine-boom'},
      {from:'them',text:'do not accept anything. do not speak.'},
      {from:'me',text:'they are handing me a microphone'},
      {from:'them',text:'PUT IT DOWN'},
      {from:'me',text:'they want a blessing. i have to say something.'},
      {from:'them',text:'please tell me you didnt'},
      {from:'me',text:'i just blessed the wrong couple and they invited me to their honeymoon send-off.',photo:3,sfx:'dramatic-hit'},
    ]
  },
  {
    id:'spare-room',title:'Someone Is Living in Our Spare Room',hook:'we found a toothbrush in the spare room. nobody knows whose it is.',prompt:'Roommates discover signs that someone has been living in their spare room. Each roommate blames another, the clues get stranger, and the final reveal is a family member who has been quietly helping them.',contact:'Roommate',mood:'tension-riser',
    photoLabels:['The unfamiliar toothbrush','The midnight kitchen clue','Someone prepared the spare room','The unexpected guest'],photoPrompts:['A realistic close-up photo of an unfamiliar blue toothbrush standing alone in a shared bathroom cup, clean modern sink and neutral tiles','A candid late-night kitchen photo with the refrigerator door open, an empty plate and a half-eaten snack on the counter, dim warm lighting, no people','A realistic photo of a spare bedroom that has clearly been occupied: neatly made bed, folded clothes and slippers beside it, no person visible','A warm candid photo of a friendly older Black auntie sitting comfortably on the spare-room bed with a cup of tea and a small overnight bag, relaxed expression'],
    messages:[
      {from:'them',text:'whose toothbrush is this in the spare bathroom'},
      {from:'me',text:'not mine'},
      {from:'them',text:'there is food missing too'},
      {from:'me',text:'maybe the cleaner?'},
      {from:'them',text:'the cleaner doesnt sleep here'},
      {from:'me',text:'why would you say that like you know something'},
      {from:'them',text:'i heard someone in the kitchen at 3am',photo:1},
      {from:'me',text:'lock your door tonight'},
      {from:'them',text:'someone made the spare bed'},
      {from:'me',text:'we dont even have spare sheets'},
      {from:'them',text:'and someone left slippers beside the bed.',photo:2,sfx:'vine-boom'},
      {from:'me',text:'im calling the landlord'},
      {from:'them',text:'dont. i can hear someone humming'},
      {from:'me',text:'im outside. open the door'},
      {from:'them',text:'someone is in there. its your auntie.'},
      {from:'me',text:'MY AUNTIE??'},
      {from:'them',text:'she says you invited her to stay while her flat is being renovated. she has even been covering the electricity bill.',photo:3,sfx:'dramatic-hit'},
    ]
  },
  {
    id:'office-renovation',title:'The Office Renovation',hook:'my boss asked for a small renovation update. i sent photos.',prompt:'An employee gives increasingly absurd renovation updates to a boss who misunderstands the scale of the work. The final reveal is the boss has approved a much bigger plan than intended.',contact:'Boss',mood:'chaotic-orchestra',
    photoLabels:['The tiny repair','The wall comes down','The over-the-top coffee corner','The landlord’s surprise'],photoPrompts:['A realistic phone photo of a small patch of peeling paint beside an office shelf, with a paint roller and drop cloth, modest repair clearly underway','A candid office renovation photo showing a section of wall removed with safe barriers, dust sheets and building materials, desks pushed aside, believable scale','A modern office coffee corner with a small decorative tabletop fountain beside a coffee machine, tasteful but unexpectedly extravagant, realistic interior photo','A property manager standing in a newly opened office reception area, looking impressed while the employee gestures toward the transformed space, natural candid workplace photo'],
    messages:[
      {from:'them',text:'how is the small office repair going?'},
      {from:'me',text:'smooth. just a little paint touch-up'},
      {from:'them',text:'good. keep it under budget'},
      {from:'me',text:'we found a small issue behind the wall',photo:0},
      {from:'them',text:'how small'},
      {from:'me',text:'apparently the old shelf was fixed to a section that needed proper repair.'},
      {from:'them',text:'what does that mean'},
      {from:'me',text:'we had to remove the shelf. and the wall.'},
      {from:'them',text:'YOU REMOVED A WALL?'},
      {from:'me',text:'but the light is better now',photo:1,sfx:'vine-boom'},
      {from:'them',text:'put the wall back'},
      {from:'me',text:'we also found room for a coffee corner'},
      {from:'them',text:'no more spending'},
      {from:'me',text:'we added a tiny tabletop fountain beside the coffee machine.',photo:2},
      {from:'them',text:'i am coming over'},
      {from:'me',text:'great. we named it the executive waterfall'},
      {from:'them',text:'this is not funny'},
      {from:'me',text:'the landlord just saw the new layout. he wants to turn that corner into a shared reception and rent it to the neighbouring company.',photo:3,sfx:'dramatic-hit'},
    ]
  },
  {
    id:'child-promoted',title:'Your Child Has Been Promoted',hook:'the school called. apparently my child has been promoted.',prompt:'A parent receives increasingly bizarre school updates suggesting their child has been promoted through school roles. The final twist reveals the child has been elected to a very real, very unexpected position.',contact:'School Admin',mood:'sneaky-comedy',
    photoLabels:['The school’s first notice','The very official nameplate','The student election','The new snack policy'],photoPrompts:['A realistic close-up photo of a school envelope and a neatly printed notice on a parent’s kitchen table beside pencils and a school diary, text not legible','A child-sized classroom desk with a polished nameplate and a small stack of exercise books, the nameplate lettering blurred and unreadable, realistic school setting','A candid photo of a primary-school assembly in a bright hall, children applauding as one confident child stands near a teacher holding a ballot box, warm documentary photography','A cheerful school-age child proudly holding a simple student council certificate beside a teacher, classmates smiling in the background, no readable text'],
    messages:[
      {from:'them',text:'Good afternoon. Your child has been promoted.'},
      {from:'me',text:'promoted to what?'},
      {from:'them',text:'class line leader. effective immediately.'},
      {from:'me',text:'oh thats lovely'},
      {from:'them',text:'the teacher says the class now waits for your child before moving'},
      {from:'me',text:'that sounds… powerful'},
      {from:'them',text:'they have requested a larger chair.'},
      {from:'me',text:'please tell me this is a joke'},
      {from:'them',text:'the teacher has even made a nameplate for the desk.',photo:1},
      {from:'me',text:'why does it say deputy head'},
      {from:'them',text:'the class held a small election for the student council.'},
      {from:'me',text:'AN ELECTION?'},
      {from:'them',text:'your child won the student council vote. the runner-up has requested a recount.',photo:2,sfx:'vine-boom'},
      {from:'me',text:'what are the responsibilities'},
      {from:'them',text:'morning announcements, lost property and snack policy'},
      {from:'me',text:'snack policy??'},
      {from:'them',text:'the new head student has proposed a no-raisins snack policy. your child has officially approved it.',photo:3,sfx:'dramatic-hit'},
    ]
  },
  {
    id:'restaurant-reservation',title:'The Restaurant Reservation',hook:'i booked a table for two. they prepared for 200.',prompt:'A simple restaurant reservation becomes a chain of booking mix-ups. The restaurant assumes a major event is happening, the guest tries to correct it, and the final reveal makes them the guest of honour.',contact:'Restaurant',mood:'chaotic-orchestra',
    photoLabels:['The table-for-two booking','The private-room mix-up','The anniversary guests arrive','The mistaken guest of honour'],photoPrompts:['A realistic close-up photo of a smartphone displaying a restaurant reservation confirmation for two at 7 PM, all personal details and text softly blurred, no logos','A candid photo of a restaurant private dining room unexpectedly decorated with gold balloons, flowers and an anniversary table arrangement, warm realistic lighting','A restaurant entrance where a large multigenerational family group arrives carrying a cake and flowers, staff looking welcoming, candid smartphone photography','A bewildered young Black diner standing beside a decorated anniversary cake and microphone as an older couple enter the restaurant behind them, funny but believable candid photo'],
    messages:[
      {from:'me',text:'hi, just confirming my table for two at 7'},
      {from:'them',text:'Certainly. We have prepared everything.'},
      {from:'me',text:'everything?'},
      {from:'them',text:'the private room, as requested'},
      {from:'me',text:'i requested a normal table'},
      {from:'them',text:'we have the decorations ready',photo:1},
      {from:'me',text:'what decorations'},
      {from:'them',text:'the anniversary package'},
      {from:'me',text:'its a first date'},
      {from:'them',text:'oh. congratulations anyway.'},
      {from:'me',text:'please remove the balloons'},
      {from:'them',text:'the anniversary guests have started arriving.',photo:2,sfx:'vine-boom'},
      {from:'me',text:'WHAT GUESTS'},
      {from:'them',text:'your name matches the booking for a 50th anniversary party in the same room.'},
      {from:'me',text:'my name is not that rare'},
      {from:'them',text:'the family thinks you are the guest of honour. they have brought out the cake.'},
      {from:'me',text:'i am standing beside 40 strangers'},
      {from:'them',text:'they have asked you to make the first speech.',photo:3,sfx:'dramatic-hit'},
      {from:'me',text:'the actual couple just walked in. they think im the surprise singer.'},
    ]
  }
];

const PLACEHOLDER = '/assets/prank-studio/starter-visual-placeholder.svg';

function beat(id: string, sender: 'me'|'them', text: string, pauseAfterMs: number, sfx: PrankBeat['sfx'] = 'none', chatId?: string): PrankBeat {
  return { id, sender, kind:'text', text, ...(chatId ? {chatId} : {}), typingMs: Math.min(2400, Math.max(450, text.length * 48)), pauseAfterMs, sfx, reaction:'none', clockDeltaMin:0 };
}

export function createViralStarterProjects(): PrankReelProject[] {
  const now = new Date().toISOString();
  return stories.map(story => {
    const photos = story.photoLabels.map((label, index) => ({
      id: `scene-${index + 1}`, label, captionPrompt: story.photoPrompts[index],
      imageUrl: PLACEHOLDER, aspectRatio: '3:4' as const, isHookClip: true,
    }));
    const beats: PrankBeat[] = [];
    story.messages.forEach((message, index) => {
      const pause = message.pause ?? (message.photo !== undefined ? 1050 : 720 + (index % 3) * 120);
      if (message.photo !== undefined) {
        const photo = photos[message.photo];
        beats.push({ id:`beat-${index + 1}`, sender:message.from, kind:'photo', photoId:photo.id, typingMs:message.from === 'them' ? 850 : undefined, pauseAfterMs:pause, sfx:message.sfx ?? 'none', ...(message.chatId ? {chatId:message.chatId} : {}), reaction:message.sfx === 'vine-boom' ? 'exclamation' : 'none', clockDeltaMin:0 });
      } else {
        beats.push(beat(`beat-${index + 1}`, message.from, message.text, pause, message.sfx ?? 'none', message.chatId));
      }
    });
    const format = story.id === 'suspicious-neighbour' || story.id === 'spare-room' ? 'overlay-bg' : 'ios-keyboard';
    return {
      id:`prank-viral-${story.id}`, title:story.title, prompt:story.prompt, format, createdAt:now, updatedAt:now,
      hook:{ enabled:true, caption:story.hook, photoIds:photos.map(photo=>photo.id), clipDurationMs:820 },
      contact:{ name:story.contact, avatarInitials:story.contact.slice(0,1).toUpperCase(), avatarColor:'#5865A8', startTime:'9:41', threadTimestamp:'Today 9:41 PM' },
      chatContacts: (story.chats ?? []).map(chat => ({id:chat.id,contact:chat.contact})),
      backgroundPhotoId:format === 'overlay-bg' ? photos[0].id : undefined,
      photos, decoyPhotos:[], beats,
      audio:{ musicMood:story.mood, musicVolume:0.42, sfxEnabled:true, sfxVolume:0.9, keyboardSfxEnabled:true },
      realism:{...DEFAULT_PRANK_REALISM}, typingSpeed:'natural',
    };
  });
}

export const VIRAL_STARTER_CATALOG = stories.map(story => ({
  id:`prank-viral-${story.id}`, title:story.title, hook:story.hook, format:story.id === 'last-message' || story.id === 'suspicious-neighbour' || story.id === 'spare-room' ? 'overlay-bg' as const : 'ios-keyboard' as const,
}));
