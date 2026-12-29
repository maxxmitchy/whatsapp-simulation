import type { PrankBeat, PrankReelProject } from './prankTypes';
import {
  DEFAULT_DECOY_CAMERA_ROLL,
  DEFAULT_PRANK_ENDING,
  DEFAULT_PRANK_REALISM,
  DEFAULT_PRANK_STAGING,
  DEFAULT_PRANK_VOICEOVER,
} from './prankTypes';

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
    photoLabels:['Jay’s suspicious message','The identical brothers','The two women compare proof','Both brothers are exposed'], photoPrompts:['A young Black woman with long neat braids, gold hoop earrings and a pink sweatshirt sitting in a warm bedroom, shocked while reading a message on her smartphone, cinematic realistic photography','Two nearly identical young Black twin brothers in their mid twenties standing side by side outdoors, one in a black hoodie and one in a cream polo, clearly recognizable as twins, cinematic realistic photography','Two young Black women sitting close together comparing evidence on one smartphone, one with long braids wearing a pink sweatshirt, the other with voluminous natural curls wearing a black top, both visibly shocked, cinematic realistic photography','Two young Black women confronting two nearly identical Black twin brothers in a living room, the braided woman in pink points angrily while the curly-haired woman in black looks furious, both brothers visibly caught and uncomfortable, cinematic realistic photography'],
    messages:[
      {from:'them',text:'we need to talk. if anyone asks, we broke up three weeks ago.'},
      {from:'me',text:'what? jay, we were together yesterday.'},
      {from:'them',text:'please. just dont tell anyone what happened.'},
      {from:'me',text:'you cant say that and disappear. what are you hiding?'},
      {from:'me',text:'jay? answer me.'},
      {from:'them',text:'Hi. My name is Maya. I think we need to talk about Jay.',photo:0,chatId:'maya'},
      {from:'me',text:'who are you? how do you know my boyfriend?',chatId:'maya'},
      {from:'them',text:'because Jay has been my boyfriend for six months too.',chatId:'maya'},
      {from:'me',text:'THAT IS NOT POSSIBLE.',chatId:'maya'},
      {from:'them',text:'he told me he was single. I have photos and dates.',chatId:'maya'},
      {from:'me',text:'send them. now.',chatId:'maya'},
      {from:'them',text:'look at this picture. tell me who you see.',photo:1,sfx:'vine-boom',chatId:'maya'},
      {from:'me',text:'thats jay. obviously.',chatId:'maya'},
      {from:'them',text:'look at the man on the RIGHT. thats his twin brother, Jordan.',chatId:'maya'},
      {from:'me',text:'he has a TWIN?',chatId:'maya'},
      {from:'them',text:'Jay said Jordan was away. Jordan told me he was Jay.',chatId:'maya'},
      {from:'me',text:'so they were switching places and dating us both?',chatId:'maya'},
      {from:'them',text:'compare our photos. same dates. same places. different brothers.',photo:2,sfx:'dramatic-hit',chatId:'maya'},
      {from:'me',text:'im calling Jay—or Jordan. i dont even know who will answer.',chatId:'maya'},
      {from:'them',text:'im already outside. lets hear them explain it to our faces.',chatId:'maya'},
      {from:'me',text:'both of you. living room. NOW.',photo:3,sfx:'vine-boom',chatId:'primary'},
      {from:'them',text:'please let me explain.',chatId:'primary'},
      {from:'me',text:'which one of you am i supposed to believe?',chatId:'primary'},
      {from:'them',text:'…',chatId:'primary'},
      {from:'me',text:'that silence just answered everything.',sfx:'dramatic-hit',chatId:'primary'},
    ]
  },
  {
    id:'boss-side-hustle',title:'My Boss Found My Side Hustle',hook:'my boss asked what i do after work… i panicked 💀',prompt:'An employee accidentally reveals a side hustle to a boss; the boss misunderstands the business, asks for a quote, and the final twist is the entire office has already become a customer.',contact:'Manager',mood:'sneaky-comedy',
    photoLabels:['The midnight packing shift','The mystery order','The office delivery','The manager’s proposal'],photoPrompts:['A believable candid smartphone photo of a young Black employee packing neat snack boxes at a small home dining table late at night, tape, labels and biscuits visible, warm apartment lighting, no readable text','A close-up phone photo of fourteen identical premium snack boxes stacked beside an office reception desk, one box addressed with a simple blank label, realistic workplace lighting, no legible writing','A candid office photo of coworkers gathered around an open snack survival box containing biscuits, mints and earplugs, amused expressions, believable modern office, no logos or readable text','A natural candid photo of a manager in a modern office holding one sample snack box and smiling despite trying to look serious, employee partly visible, realistic smartphone photography'],
    messages:[
      {from:'them',text:'what were you doing after work yesterday?'},
      {from:'me',text:'nothing much. just my little side thing'},
      {from:'them',text:'side thing?'},
      {from:'me',text:'i make little meeting survival boxes. snacks, mints, earplugs. nothing serious.'},
      {from:'them',text:'you sell WHAT'},
      {from:'me',text:'meeting survival boxes. discreet delivery.',photo:0},
      {from:'them',text:'is that why there are 14 packages downstairs?'},
      {from:'me',text:'those are the premium corporate orders 😭',photo:1},
      {from:'them',text:'one has my name on it.'},
      {from:'me',text:'please dont open that one'},
      {from:'them',text:'it says "quarterly review emergency kit".',photo:2,sfx:'vine-boom'},
      {from:'me',text:'its mostly biscuits and noise cancelling earplugs'},
      {from:'them',text:'the entire team has already ordered one.'},
      {from:'me',text:'how did the entire team find out?'},
      {from:'them',text:'and i want to discuss your pricing. monday. 9am.'},
      {from:'me',text:'am i in trouble'},
      {from:'them',text:'no. procurement wants a vendor number. also bring me the spicy one.',sfx:'dramatic-hit'},
    ]
  },
  {
    id:'suspicious-neighbour',title:'The Suspicious Neighbour',hook:'my neighbour said nobody came to my house… so who delivered THIS?',prompt:'A neighbour becomes convinced a mysterious delivery is evidence of a crime. The group chat investigates increasingly harmless clues until the final reveal exposes the neighbour’s own secret.',contact:'Tunde',mood:'suspense-pizzicato',
    photoLabels:['The unclaimed parcel','The hallway footprints','The midnight visitor','The birthday surprise'],photoPrompts:['A realistic phone snapshot of a large plain cardboard parcel outside a modern apartment door, only the flat number visible and no readable shipping labels','A realistic apartment corridor photo showing a few small muddy footprints leading from the lift toward one doorway, natural overhead lighting, no people','A slightly grainy but believable security-camera-style still of an older Black woman carrying a potted houseplant down an apartment corridor at night, timestamp indistinct and no text','A candid photo of a neighbour hiding behind an apartment doorway with a birthday cake, looking sheepish and amused, realistic indoor lighting'],
    messages:[
      {from:'them',text:'did you order something strange today?'},
      {from:'me',text:'define strange'},
      {from:'them',text:'a box arrived with no name. just your apartment number.',photo:0},
      {from:'me',text:'not mine. dont touch it'},
      {from:'them',text:'there are footprints. tiny ones.'},
      {from:'me',text:'tunde please 😭'},
      {from:'them',text:'i checked the hallway camera. look at these footprints.',photo:1},
      {from:'me',text:'why are you investigating my doorstep'},
      {from:'them',text:'the camera caught someone returning late with a houseplant.',photo:2,sfx:'vine-boom'},
      {from:'me',text:'thats my auntie. she waters my plants when im away.'},
      {from:'them',text:'your auntie is involved?'},
      {from:'me',text:'she waters my plants when im away'},
      {from:'them',text:'then why did the parcel shift across the hallway overnight?'},
      {from:'me',text:'because the box is empty. the planter inside has wheels.'},
      {from:'them',text:'…'},
      {from:'me',text:'tunde why are you hiding behind my door'},
      {from:'them',text:'i ordered your surprise birthday cake and the delivery guy left it at the wrong flat.',photo:3,sfx:'dramatic-hit'},
    ]
  },
  {
    id:'family-whatsapp',title:'The Family WhatsApp Disaster',hook:'i sent ONE message to the family group. big mistake.',prompt:'A harmless message intended for one relative lands in the family group and triggers a chain of misunderstandings, competing explanations and an unexpected family confession.',contact:'Mum',mood:'chaotic-orchestra',
    photoLabels:['The accidental group message','The family starts investigating','Grandma’s anniversary clue','The real surprise'],photoPrompts:['A close-up candid photo of a smartphone in someone’s hand showing a generic family group chat with one awkwardly sent message, screen content softly out of focus and unreadable, no brand marks','A lively multigenerational Black Nigerian family gathered in a living room, several relatives looking down at their phones with curious expressions, candid realistic photography','A family dining table with an old wedding photograph, a simple anniversary invitation and snacks arranged together, warm home lighting, no readable text','A joyful older Black woman at a family gathering holding hands with her husband beside a small anniversary cake, relatives smiling in the background, heartfelt candid photo'],
    messages:[
      {from:'me',text:'dont tell mum about saturday. she will make it a whole thing'},
      {from:'them',text:'it went to the family group. everyone has seen it.'},
      {from:'me',text:'NO NO NO'},
      {from:'them',text:'mum says everyone is asking what is happening on saturday.'},
      {from:'them',text:'now mum wants to know why saturday is a secret.'},
      {from:'me',text:'nothing. absolutely nothing.'},
      {from:'them',text:'uncle has apparently bought matching shirts for the surprise.'},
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
        // A photo beat has no text payload. Preserve any accompanying message
        // as its own chat beat so the conversation is not silently truncated.
        if (message.text.trim()) {
          beats.push(beat(`beat-${index + 1}-text`, message.from, message.text, Math.min(900, pause), 'none', message.chatId));
        }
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
      photos, decoyPhotos: DEFAULT_DECOY_CAMERA_ROLL, beats,
      audio:{ musicMood:story.mood, musicVolume:0.42, sfxEnabled:true, sfxVolume:0.9, keyboardSfxEnabled:true },
      realism:{...DEFAULT_PRANK_REALISM},
      staging:{...DEFAULT_PRANK_STAGING, mode: format === 'overlay-bg' ? 'fullscreen' : 'pov-hand'},
      ending:{...DEFAULT_PRANK_ENDING, type: story.id === 'last-message' ? 'incoming-call' : 'none', callerName: story.contact, callerSubtitle: 'mobile'},
      voiceover:{...DEFAULT_PRANK_VOICEOVER},
      typingSpeed:'natural',
    };
  });
}

export const VIRAL_STARTER_CATALOG = stories.map(story => ({
  id:`prank-viral-${story.id}`, title:story.title, hook:story.hook, format:story.id === 'last-message' || story.id === 'suspicious-neighbour' || story.id === 'spare-room' ? 'overlay-bg' as const : 'ios-keyboard' as const,
}));
