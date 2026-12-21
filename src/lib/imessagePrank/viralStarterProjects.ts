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
    chats:[{id:'maya',contact:{name:'Maya',subtitle:'iMessage',avatarInitials:'M',avatarColor:'#A45BC7',startTime:'11:57',threadTimestamp:'Today 11:57 PM'}}],
    photoLabels:['Jay’s suspicious message','The identical brothers','The two women compare proof','Both brothers are exposed'], photoPrompts:['A young Black woman with long neat braids, gold hoop earrings and a pink sweatshirt sitting in a warm bedroom, shocked while reading a message on her smartphone, cinematic realistic photography','Two nearly identical young Black twin brothers in their mid twenties standing side by side outdoors, one in a black hoodie and one in a cream polo, clearly recognizable as twins, cinematic realistic photography','Two young Black women sitting close together comparing evidence on one smartphone, one with long braids wearing a pink sweatshirt, the other with voluminous natural curls wearing a black top, both visibly shocked, cinematic realistic photography','Two young Black women confronting two nearly identical Black twin brothers in a living room, the braided woman in pink points angrily while the curly-haired woman in black looks furious, both brothers visibly caught and uncomfortable, cinematic realistic photography'],
    messages:[
      {from:'them',text:'we need to talk. if anyone asks, we broke up three weeks ago.'},
      {from:'me',text:'what? jay, we were together yesterday.'},
      {from:'them',text:'please. just dont tell anyone what happened.'},
      {from:'me',text:'you cant say that and disappear. what are you hiding?'},
      {from:'me',text:'jay? answer me.'},
      {from:'them',text:'Unknown number: Hi. My name is Maya. I think we need to talk about Jay.',photo:0,chatId:'maya'},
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
      {from:'me',text:'they planned this together. im calling them both.',chatId:'maya'},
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
    photoLabels:['The after-hours setup','The suspicious order','The office delivery','The boss reveal'],photoPrompts:['A small neat home side business packing online orders on a table','A huge unexpected stack of labeled parcels at a doorway','Office coworkers gathered around a comically large delivery pile','A stern manager holding a tiny handmade product and trying not to smile'],
    messages:[
      {from:'them',text:'what were you doing after work yesterday?'},
      {from:'me',text:'nothing much. just my little side thing'},
      {from:'them',text:'side thing?'},
      {from:'me',text:'i sell custom desk snacks to people who hate meetings'},
      {from:'them',text:'you sell WHAT'},
      {from:'me',text:'meeting survival boxes. discreet delivery.',photo:0},
      {from:'them',text:'is that why there are 14 packages downstairs?'},
      {from:'me',text:'those are the premium corporate orders 😭',photo:1},
      {from:'them',text:'one has my name on it.'},
      {from:'me',text:'please dont open that one'},
      {from:'them',text:'it says "quarterly review emergency kit".',photo:2,sfx:'vine-boom'},
      {from:'me',text:'its mostly biscuits and noise cancelling earplugs'},
      {from:'them',text:'the entire team has ordered one.'},
      {from:'me',text:'wait what'},
      {from:'them',text:'and i want to discuss your pricing. monday. 9am.'},
      {from:'me',text:'am i in trouble'},
      {from:'them',text:'no. procurement wants a vendor number. also bring me the spicy one.',sfx:'dramatic-hit'},
    ]
  },
  {
    id:'suspicious-neighbour',title:'The Suspicious Neighbour',hook:'my neighbour said nobody came to my house… so who delivered THIS?',prompt:'A neighbour becomes convinced a mysterious delivery is evidence of a crime. The group chat investigates increasingly harmless clues until the final reveal exposes the neighbour’s own secret.',contact:'Tunde',mood:'suspense-pizzicato',
    photoLabels:['The strange parcel','The hallway clue','The midnight evidence','The real secret'],photoPrompts:['A plain oversized cardboard parcel outside an apartment door','An apartment hallway with a trail of tiny muddy footprints','A blurry security camera still of someone carrying a ridiculous houseplant','A neighbour holding an absurdly large birthday cake behind their back'],
    messages:[
      {from:'them',text:'did you order something strange today?'},
      {from:'me',text:'define strange'},
      {from:'them',text:'a box arrived with no name. just your apartment number.',photo:0},
      {from:'me',text:'not mine. dont touch it'},
      {from:'them',text:'there are footprints. tiny ones.'},
      {from:'me',text:'tunde please 😭'},
      {from:'them',text:'i checked the hallway camera.',photo:1},
      {from:'me',text:'why are you investigating my doorstep'},
      {from:'them',text:'someone came back at 2am carrying a plant.',photo:2,sfx:'vine-boom'},
      {from:'me',text:'that is literally my auntie'},
      {from:'them',text:'your auntie is involved?'},
      {from:'me',text:'she waters my plants when im away'},
      {from:'them',text:'then why is the parcel moving'},
      {from:'me',text:'because its a self-watering planter. the box is empty.'},
      {from:'them',text:'…'},
      {from:'me',text:'tunde why are you hiding behind my door'},
      {from:'them',text:'i ordered your surprise birthday cake and the delivery guy left it at the wrong flat.',photo:3,sfx:'dramatic-hit'},
    ]
  },
  {
    id:'family-whatsapp',title:'The Family WhatsApp Disaster',hook:'i sent ONE message to the family group. big mistake.',prompt:'A harmless message intended for one relative lands in the family group and triggers a chain of misunderstandings, competing explanations and an unexpected family confession.',contact:'Mum',mood:'chaotic-orchestra',
    photoLabels:['The wrong screenshot','The aunties assemble','The family evidence','The unexpected confession'],photoPrompts:['A smartphone showing a message sent to a busy family group chat','A funny family gathering with relatives all staring at their phones','A chaotic dining table covered with printed screenshots and snacks','A smiling older relative holding a surprise envelope at a family gathering'],
    messages:[
      {from:'me',text:'dont tell mum about saturday. she will make it a whole thing'},
      {from:'them',text:'Message delivered to Family Legends 😂'},
      {from:'me',text:'NO NO NO'},
      {from:'them',text:'Aunty: what is happening on saturday?'},
      {from:'them',text:'Mum: what are you hiding from me?'},
      {from:'me',text:'nothing. absolutely nothing.'},
      {from:'them',text:'Uncle: is this the surprise? i already bought matching shirts.'},
      {from:'me',text:'WHAT SURPRISE'},
      {from:'them',text:'Aunty: i have invited the pastor.',photo:1},
      {from:'me',text:'please cancel the pastor 😭'},
      {from:'them',text:'Mum: i knew about saturday. i was waiting for you to tell me.'},
      {from:'me',text:'you knew??'},
      {from:'them',text:'Mum: yes. i saw the venue booking on your laptop.'},
      {from:'me',text:'so why is everyone panicking'},
      {from:'them',text:'Grandma: because saturday is my wedding anniversary and nobody remembered.',photo:2,sfx:'vine-boom'},
      {from:'me',text:'grandma you are married 54 years. we remember!'},
      {from:'them',text:'Grandma: good. because i booked the hall. you are all helping me renew my vows.',photo:3,sfx:'dramatic-hit'},
    ]
  },
  {
    id:'suddenly-famous',title:'My Friend Is Suddenly Famous',hook:'my friend went viral for something he DIDNT DO 😭',prompt:'A friend is mistaken for a viral celebrity after appearing in the background of a clip. The group exploits the misunderstanding until the actual celebrity joins the chat with a request.',contact:'Kola',mood:'sneaky-comedy',
    photoLabels:['The viral clip','The lookalike comments','The fake fan queue','The real celebrity'],photoPrompts:['A funny candid street photo with an ordinary man accidentally in the background of a viral moment','A phone screen with a social media post and many excited comments, no readable brand logos','A small crowd taking selfies with a confused ordinary man','A confident stylish lookalike arriving beside the confused man, realistic'],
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
    photoLabels:['The invitation','The wrong venue','The VIP mix-up','The microphone moment'],photoPrompts:['An elegant wedding invitation on a car passenger seat','A beautifully decorated but unfamiliar wedding reception hall','A confused guest being greeted like an honoured VIP at a wedding','A nervous guest holding a microphone before a wedding crowd'],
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
    photoLabels:['The toothbrush','The midnight snack','The hidden setup','The unexpected guest'],photoPrompts:['A single unfamiliar toothbrush in a clean shared bathroom','An open fridge with a plate of food missing and a sticky note','A spare bedroom with a neatly made bed and slippers, no person visible','A friendly older relative sitting comfortably in the spare room with tea'],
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
      {from:'them',text:'there are slippers by the bed',photo:2,sfx:'vine-boom'},
      {from:'me',text:'im calling the landlord'},
      {from:'them',text:'dont. i can hear someone humming'},
      {from:'me',text:'im outside. open the door'},
      {from:'them',text:'its… your auntie.'},
      {from:'me',text:'MY AUNTIE??'},
      {from:'them',text:'she says you asked her to stay here while she renovates. she has been paying the electricity bill.',photo:3,sfx:'dramatic-hit'},
    ]
  },
  {
    id:'office-renovation',title:'The Office Renovation',hook:'my boss asked for a small renovation update. i sent photos.',prompt:'An employee gives increasingly absurd renovation updates to a boss who misunderstands the scale of the work. The final reveal is the boss has approved a much bigger plan than intended.',contact:'Boss',mood:'chaotic-orchestra',
    photoLabels:['The small repair','The unexpected upgrade','The new office feature','The boss arrives'],photoPrompts:['A tiny office wall repair with paint and a small ladder','An office desk surrounded by an absurd amount of renovation materials','A modern office corner with a ridiculous indoor water feature','A manager standing stunned in a newly transformed office'],
    messages:[
      {from:'them',text:'how is the small office repair going?'},
      {from:'me',text:'smooth. just a little paint touch-up'},
      {from:'them',text:'good. keep it under budget'},
      {from:'me',text:'we found a small issue behind the wall',photo:0},
      {from:'them',text:'how small'},
      {from:'me',text:'the wall was apparently load-bearing for the old shelf'},
      {from:'them',text:'what does that mean'},
      {from:'me',text:'we had to remove the shelf. and the wall.'},
      {from:'them',text:'YOU REMOVED A WALL?'},
      {from:'me',text:'but the light is better now',photo:1,sfx:'vine-boom'},
      {from:'them',text:'put the wall back'},
      {from:'me',text:'we also found room for a coffee corner'},
      {from:'them',text:'no more spending'},
      {from:'me',text:'the coffee corner has a tiny fountain',photo:2},
      {from:'them',text:'i am coming over'},
      {from:'me',text:'great. we named it the executive waterfall'},
      {from:'them',text:'this is not funny'},
      {from:'me',text:'the landlord just called it the new reception area. he wants to rent it to another company.',photo:3,sfx:'dramatic-hit'},
    ]
  },
  {
    id:'child-promoted',title:'Your Child Has Been Promoted',hook:'the school called. apparently my child has been promoted.',prompt:'A parent receives increasingly bizarre school updates suggesting their child has been promoted through school roles. The final twist reveals the child has been elected to a very real, very unexpected position.',contact:'School Admin',mood:'sneaky-comedy',
    photoLabels:['The first notice','The new title','The school announcement','The final promotion'],photoPrompts:['A formal school notice on a desk beside pencils','A child-sized desk with a humorous nameplate reading assistant principal','A school assembly with students cheering, realistic candid photo','A child proudly holding a small student council certificate'],
    messages:[
      {from:'them',text:'Good afternoon. Your child has been promoted.'},
      {from:'me',text:'promoted to what?'},
      {from:'them',text:'class line leader. effective immediately.'},
      {from:'me',text:'oh thats lovely'},
      {from:'them',text:'the teacher says the class now waits for your child before moving'},
      {from:'me',text:'that sounds… powerful'},
      {from:'them',text:'they have requested a larger chair.'},
      {from:'me',text:'please tell me this is a joke'},
      {from:'them',text:'we have issued a nameplate',photo:1},
      {from:'me',text:'why does it say deputy head'},
      {from:'them',text:'there was a minor election'},
      {from:'me',text:'AN ELECTION?'},
      {from:'them',text:'your child won by 17 votes. the other candidate has requested a recount.',photo:2,sfx:'vine-boom'},
      {from:'me',text:'what are the responsibilities'},
      {from:'them',text:'morning announcements, lost property and snack policy'},
      {from:'me',text:'snack policy??'},
      {from:'them',text:'the new head student has banned raisins. your child has approved it.',photo:3,sfx:'dramatic-hit'},
    ]
  },
  {
    id:'restaurant-reservation',title:'The Restaurant Reservation',hook:'i booked a table for two. they prepared for 200.',prompt:'A simple restaurant reservation becomes a chain of booking mix-ups. The restaurant assumes a major event is happening, the guest tries to correct it, and the final reveal makes them the guest of honour.',contact:'Restaurant',mood:'chaotic-orchestra',
    photoLabels:['The booking confirmation','The decorated room','The surprise crowd','The final announcement'],photoPrompts:['A restaurant reservation confirmation on a phone for two people','A restaurant dining room extravagantly decorated with balloons and flowers','A restaurant entrance with a large crowd waiting and looking excited','A bewildered diner standing beside a birthday cake and a microphone'],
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
      {from:'them',text:'the guests have arrived',photo:2,sfx:'vine-boom'},
      {from:'me',text:'WHAT GUESTS'},
      {from:'them',text:'your booking name matches a 50th anniversary party'},
      {from:'me',text:'my name is not that rare'},
      {from:'them',text:'the family has been waiting for you. they brought a cake.'},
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
