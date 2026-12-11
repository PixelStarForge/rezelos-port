// The game's characters and looks, using the actual Live2D models from the story viewer.
// Each entry maps to a live2d model directory (viewer/public/live2d/<id>), with display names,
// signature quotes, greet lines, and tap reaction lines.

export const DEFAULT_CHARACTER = 'emilia01';

const DEFAULT_MOTIONS = ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'];

export const CHARACTERS = [
  // --- Emilia ---
  {
    id: 'emilia01', name: 'Emilia', outfit: 'Default', initial: 'E', color: 0x8a7cf8,
    quote: 'Sorry to keep you waiting. I\'m Emilia.',
    greetLines: ['Sorry to keep you waiting. I\'m Emilia.', 'Welcome back! I\'m so glad you\'re safe.', 'Let\'s do our best again today!', 'My name is Emilia. Just Emilia.'],
    tapLines: ['Ehehe, that tickles!', 'W-What is it? Poke-poking me all of a sudden...', 'Geez, Subaru... Wait, huh?', 'I was super-duper surprised!', 'Did you call for me?', 'Ehehe, I\'m feeling kind of embarrassed.', 'Puck is taking a nap right now.'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_doya', 'act_unazuku'],
  },
  {
    id: 'emilia_hood01', name: 'Emilia', outfit: 'Hood', initial: 'E', color: 0x8a7cf8,
    quote: 'Just call me Emilia.',
    greetLines: ['My name is Emilia. I don\'t have a family name. Just call me Emilia.', 'Welcome back! Are you hurt?'],
    tapLines: ['Wearing my hood makes me feel a little more at ease.', 'Ehehe, don\'t poke me.', 'I\'m super-duper happy!'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri'],
  },
  {
    id: 'emilia_nemaki03', name: 'Emilia', outfit: 'Sleepwear', initial: 'E', color: 0x8a7cf8,
    quote: 'The moon is super-duper pretty tonight.',
    greetLines: ['The moon is super-duper pretty tonight.', 'Yawn... I\'m getting a little sleepy.'],
    tapLines: ['Geez, stop playing tricks on me.', 'Ehehe, are you ready for bed?', 'Let\'s wake up together tomorrow morning too.'],
    tapMotions: ['act_hohoemu', 'act_egao', 'act_bikkuri'],
  },
  {
    id: 'emilia_dress01', name: 'Emilia', outfit: 'Dress', initial: 'E', color: 0x8a7cf8,
    quote: 'Today is a special day, after all.',
    greetLines: ['Today is a special day, after all.', 'Does this dress look good on me...?'],
    tapLines: ['Ehehe, I wonder if I can dance well.', 'Make sure to escort me so I don\'t trip.', 'This feels like it\'ll become a special memory!'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_doya'],
  },
  {
    id: 'emilia_pink01', name: 'Emilia', outfit: 'Casual', initial: 'E', color: 0x8a7cf8,
    quote: 'A \'date\' is so much fun.',
    greetLines: ['A \'date\' is such a fun thing.', 'Sorry to keep you waiting! Where should we go?'],
    tapLines: ['Is it okay if I hold your hand?', 'Ehehe, I\'m super-duper excited!', 'Let\'s talk a whole lot today!'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri'],
  },
  {
    id: 'emilia_mizugi01', name: 'Emilia', outfit: 'Swimsuit', initial: 'E', color: 0x8a7cf8,
    quote: 'The sky and the water are both blue and super-duper pretty!',
    greetLines: ['The sky and the water are both blue and super-duper pretty!', 'Want to play in the water with me?'],
    tapLines: ['Kya! Water splashed over here!', 'Ehehe, the water is cool and feels so good~', 'I won\'t lose in a swimming race!'],
    tapMotions: ['act_egao', 'act_bikkuri', 'act_hohoemu'],
  },
  {
    id: 'emilia_bunny01', name: 'Emilia', outfit: 'Bunny', initial: 'E', color: 0x8a7cf8,
    quote: 'Welcome to Welcome Bunny!',
    greetLines: ['Welcome to Welcome Bunny!', 'T-These ears... are kind of embarrassing.'],
    tapLines: ['Hop, hop... Wait, is this right?', 'Geez, don\'t stare at me so much~', 'Ehehe, I\'m glad if it suits me!'],
    tapMotions: ['act_egao', 'act_bikkuri', 'act_doya'],
  },
  {
    id: 'emilia_wedding01', name: 'Emilia', outfit: 'Bride', initial: 'E', color: 0x8a7cf8,
    quote: 'They say becoming a bride is a girl\'s dream.',
    greetLines: ['They say becoming a bride is a girl\'s dream.', 'I\'ll cherish our lifelong vow.'],
    tapLines: ['Will you stay by my side forever...?', 'Ehehe, I\'m so happy it feels like a dream.', 'I look forward to being with you from now on too.'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri'],
  },
  {
    id: 'emilia_xmas01', name: 'Emilia', outfit: 'Christmas', initial: 'E', color: 0x8a7cf8,
    quote: 'Merry Christmas!',
    greetLines: ['Merry Christmas!', 'Let\'s celebrate Holy Night!'],
    tapLines: ['I wonder if they\'ll be happy with their present?', 'It\'s started snowing... It\'s so pretty...', 'I made some warm soup.'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri'],
  },
  {
    id: 'emilia_quest01', name: 'Emilia', outfit: 'Hero', initial: 'E', color: 0x8a7cf8,
    quote: 'I\'m traveling as a hero.',
    greetLines: ['My name is Emilia. I\'m just starting out, but I\'m traveling as a hero.', 'Let\'s set off to save the world!'],
    tapLines: ['I\'ll overcome whatever hardship comes our way!', 'You can rely on my magic!', 'I\'m not scared as long as I\'m with my companions.'],
    tapMotions: ['act_egao', 'act_doya', 'act_unazuku'],
  },
  {
    id: 'emilia_2022swimsuit01', name: 'Emilia', outfit: 'Swimsuit 2022', initial: 'E', color: 0x8a7cf8,
    quote: 'Sparkling smiles and splashing water!',
    greetLines: ['Sparkling smiles and splashing water!', 'The breeze by the sea feels so nice.'],
    tapLines: ['Let me gather seashells by the shore!', 'Ehehe, the sun is so bright!', 'Summer\'s only just getting started!'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri'],
  },
  {
    id: 'emilia_kenkibanka01', name: 'Emilia', outfit: 'A Love Song for the Sword Demon', initial: 'E', color: 0x8a7cf8,
    quote: 'A Past to Face',
    greetLines: ['This outfit looks like it\'s from the Demi-Human War. It makes me look super strong!', 'Let me retrace the memories of the past.'],
    tapLines: ['It really makes me stand up straight.', 'I\'ll accept whatever past lies behind us.', 'Fufu, pretty dependable, right?'],
    tapMotions: ['act_egao', 'act_unazuku', 'act_doya'],
  },
  { id: 'emilia_2ndidle01', card: 10116001, name: 'Emilia', outfit: 'Light Melody', initial: 'E', color: 0x8a7cf8, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },
  { id: 'emilia_spa01', card: 10117001, name: 'Emilia', outfit: 'Hot Spring Ping-Pong', initial: 'E', color: 0x8a7cf8, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },
  { id: 'emilia_queen01', card: 10119001, name: 'Emilia', outfit: 'Crown Shining in Ice and Snow', initial: 'E', color: 0x8a7cf8, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },
  { id: 'emilia_magical01', card: 10121001, name: 'Emilia', outfit: 'Magical Girl Silver Lily', initial: 'E', color: 0x8a7cf8, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },

  // --- Rem ---
  {
    id: 'rem01', name: 'Rem', outfit: 'Maid Outfit', initial: 'R', color: 0x4fa8ff,
    quote: 'I am Subaru-kun\'s Rem.',
    greetLines: ['I am Subaru-kun\'s Rem.', 'I am Rem, a servant of Margrave Mathers.', 'I have been waiting for your return.', 'Rem will serve you to the best of her ability today as well.'],
    tapLines: ['Subaru-kun, are you going to pat Rem\'s head?', 'Fufu, Rem will forgive anything as long as it is you, Subaru-kun.', 'Rem is right here.', 'Subaru-kun, I love you.', 'Ehehe... Please touch Rem more.', 'Let us start from here. From one... no, from zero!'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku'],
  },
  {
    id: 'rem_mizugi01', name: 'Rem', outfit: 'Swimsuit', initial: 'R', color: 0x4fa8ff,
    quote: 'Flower Swaying in the Sea Breeze',
    greetLines: ['Rem will protect Subaru-kun even at the sea!', 'Does this swimsuit suit me...?'],
    tapLines: ['Your gaze makes Rem so happy, Subaru-kun.', 'Fufu, let\'s play in the water!', 'Could you please put sunscreen on Rem?'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri'],
  },
  {
    id: 'rem_wedding01', name: 'Rem', outfit: 'Bride', initial: 'R', color: 0x4fa8ff,
    quote: 'Subaru-kun\'s bride...',
    greetLines: ['Becoming Subaru-kun\'s bride... feels like a dream.', 'I offer you my eternal vow.'],
    tapLines: ['Subaru-kun, I will love you forever.', 'Rem is the happiest person in the world.', 'Fufu, please don\'t let go, okay?'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri'],
  },
  {
    id: 'rem_dress01', name: 'Rem', outfit: 'Dress', initial: 'R', color: 0x4fa8ff,
    quote: 'Gorgeous Attire',
    greetLines: ['Rem welcomes Subaru-kun in a gorgeous outfit.', 'Rem is looking forward to your escorting today.'],
    tapLines: ['Do you like Rem in a dress too?', 'Fufu, please take Rem\'s hand.', 'Rem wants you to keep looking at her forever.'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_doya'],
  },
  {
    id: 'rem_nemaki01', name: 'Rem', outfit: 'Sleepwear', initial: 'R', color: 0x4fa8ff,
    quote: 'Good night, Subaru-kun.',
    greetLines: ['Good night, Subaru-kun.', 'May you have wonderful dreams...'],
    tapLines: ['I hope Rem dreams of Subaru-kun.', 'Hehe, Rem is getting a little sleepy...', 'I will come wake you up first thing in the morning.'],
    tapMotions: ['act_hohoemu', 'act_egao', 'act_bikkuri'],
  },
  {
    id: 'rem_xmas01', name: 'Rem', outfit: 'Christmas', initial: 'R', color: 0x4fa8ff,
    quote: 'Spending the Holy Night Together',
    greetLines: ['Merry Christmas, Subaru-kun!', 'I\'m so happy to spend this holy night with you.'],
    tapLines: ['I prepared a present for you, Subaru-kun.', 'The snow is so beautiful...', 'I\'ll go brew some warm cocoa.'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri'],
  },
  {
    id: 'rem_winter01', name: 'Rem', outfit: 'Winter Clothes', initial: 'R', color: 0x4fa8ff,
    quote: 'Let\'s bundle up warm before heading out.',
    greetLines: ['Even on a snowy day, Rem will stay right by your side, Subaru-kun.', 'Please make sure to stay warm so you don\'t catch a cold.'],
    tapLines: ['Your hands are so warm, Subaru-kun...', 'Hehe, we have matching scarves.', 'Let\'s build a snowman together!'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_unazuku'],
  },
  {
    id: 'rem_ogre01', name: 'Rem', outfit: 'Demon Form', initial: 'R', color: 0x4fa8ff,
    quote: 'Rem will protect you, Subaru-kun.',
    greetLines: ['Rem will never forgive anyone who tries to harm Subaru-kun!', 'Using my demon power for your sake, Subaru-kun.'],
    tapLines: ['My horn... does it not scare you?', 'In front of you, Subaru-kun, Rem wants to be a gentle demon.', 'Rem will strike down any enemy!'],
    tapMotions: ['act_ikaru', 'act_egao', 'act_unazuku'],
  },
  {
    id: 'rem_childhood01', name: 'Rem', outfit: 'Childhood', initial: 'R', color: 0x4fa8ff,
    quote: 'As long as I\'m with Sister...',
    greetLines: ['Rem will do her best to help Sister too!', 'Um... do you need something from Rem?'],
    tapLines: ['Sister is Rem\'s pride and joy!', 'Ehehe, are you going to pat my head...?', 'I\'ll try my best to be even more helpful!'],
    tapMotions: ['act_hohoemu', 'act_egao', 'act_bikkuri'],
  },
  {
    id: 'rem_valentine01', name: 'Rem', outfit: 'Valentine\'s', initial: 'R', color: 0x4fa8ff,
    quote: 'Filled with Rem\'s Feelings',
    greetLines: ['Subaru-kun! Rem poured her heart into making this chocolate!', 'Will you accept it?'],
    tapLines: ['Is it sweet? I\'m so glad!', 'Hehe, the secret ingredient is Rem\'s love.', 'Please let Rem give you chocolate next year and the year after that, too.'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri'],
  },
  {
    id: 'rem_chocolatier01', name: 'Rem', outfit: 'Chocolatier', initial: 'R', color: 0x4fa8ff,
    quote: 'Please enjoy some sweet chocolate.',
    greetLines: ['It\'s Chocolatier Rem! Delivering delicious treats to you!', 'Rem made it just to your liking, Subaru-kun.'],
    tapLines: ['May Rem ask you to do a taste test?', 'Does this apron look good on Rem?', 'Spending a Sweet Moment Together'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_doya'],
  },
  {
    id: 'rem_magical01', name: 'Rem', outfit: 'Magical Girl', initial: 'R', color: 0x4fa8ff,
    quote: 'Magical Girl Rem-rin!',
    greetLines: ['The magical girl of love and justice, Rem-rin!', 'Rem will cast a spell just for you, Subaru-kun!'],
    tapLines: ['Ehehe, did Rem strike a cool pose?', 'When Rem waves her wand, hearts come out!', 'Your smile is Rem\'s real magic, Subaru-kun!'],
    tapMotions: ['act_egao', 'act_bikkuri', 'act_doya'],
  },
  { id: 'rem_kenkibanka01', card: 10411001, name: 'Rem', outfit: 'Flail Sweeping Away the Past', initial: 'R', color: 0x4fa8ff, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },
  { id: 'rem_quest01', card: 10412001, name: 'Rem', outfit: 'A Priest to Put You at Ease', initial: 'R', color: 0x4fa8ff, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },
  { id: 'rem_2ndidle01', card: 10416001, name: 'Rem', outfit: 'Erupting Cheers', initial: 'R', color: 0x4fa8ff, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },
  { id: 'rem_sports01', card: 10418001, name: 'Rem', outfit: 'Single-Minded Cheerleader', initial: 'R', color: 0x4fa8ff, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },
  { id: 'rem_amusementpark01', card: 10419001, name: 'Rem', outfit: 'Blissful Ferris Wheel', initial: 'R', color: 0x4fa8ff, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },

  // --- Ram ---
  {
    id: 'ram01', name: 'Ram', outfit: 'Maid Outfit', initial: 'R', color: 0xff6b8b,
    quote: 'I am Ram. If you require anything, feel free to command me.',
    greetLines: ['I am Ram. If you require anything, feel free to command me.', 'Welcome back, Barusu.', 'Today as well, I shall work tirelessly for Lord Roswaal.'],
    tapLines: ['Don\'t touch me so casually, Barusu.', 'I\'ll forgive you for being captivated by Ram\'s beauty.', 'Good grief, you really are a handful.', 'Hmph, if you\'re so free, why don\'t you make some steamed spuds?', 'Is Ram\'s gaze painful? It\'s no less than you deserve.'],
    tapMotions: ['act_doya', 'act_ikaru', 'act_egao', 'act_hohoemu'],
  },
  {
    id: 'ram_childhood01', name: 'Ram', outfit: 'Childhood', initial: 'R', color: 0xff6b8b,
    quote: 'Prodigy of the Oni Village',
    greetLines: ['I am Ram, the prodigy. None can stand beside me.', 'I will protect Rem.'],
    tapLines: ['Don\'t speak to me so casually.', 'I suppose I could show you a display of my power.', 'Lay a finger on Rem, and you\'ll regret it.'],
    tapMotions: ['act_doya', 'act_ikaru', 'act_egao'],
  },
  {
    id: 'ram_nemaki01', name: 'Ram', outfit: 'Sleepwear', initial: 'R', color: 0xff6b8b,
    quote: 'A Drowsy Morning',
    greetLines: ['It\'s a drowsy morning. Quiet down, Barusu.', 'I\'m still sleepy...'],
    tapLines: ['Don\'t wake me up, please.', '*Yawn*... I need to brew Lord Roswaal\'s tea.', 'Cold tea is more than enough for Barusu.'],
    tapMotions: ['act_hohoemu', 'act_ikaru', 'act_doya'],
  },
  {
    id: 'ram_mizugi01', name: 'Ram', outfit: 'Swimsuit', initial: 'R', color: 0xff6b8b,
    quote: 'Cool Summer Serving',
    greetLines: ['A cool, refreshing service. You should be grateful.', 'Even at the ocean, Ram\'s beauty remains untarnished.'],
    tapLines: ['Splash water on me and I will kick you into next week.', 'I shall read a book in the shade.', 'This swimsuit is meant solely for Lord Roswaal to admire.'],
    tapMotions: ['act_doya', 'act_egao', 'act_ikaru'],
  },
  {
    id: 'ram_xmas01', name: 'Ram', outfit: 'Christmas', initial: 'R', color: 0xff6b8b,
    quote: 'Holy Night Service',
    greetLines: ['Merry Christmas. Not half bad for Barusu.', 'I prepared a feast for the holy night.'],
    tapLines: ['It\'s a steamed spud cake. Savor every bite.', 'I wonder what present Lord Roswaal would like best.', 'Hmph, you could at least utter a word of thanks.'],
    tapMotions: ['act_egao', 'act_doya', 'act_hohoemu'],
  },
  {
    id: 'ram_winter01', name: 'Ram', outfit: 'Winter Clothes', initial: 'R', color: 0xff6b8b,
    quote: 'Outing on a Snowy Day',
    greetLines: ['On cold days like this, staying inside the manor is best.', 'Try not to slip on the snowy road, Barusu.'],
    tapLines: ['Your hands are cold? You\'re a hundred years too early to hold Ram\'s hand.', 'I am off to tend to Lord Roswaal\'s fireplace.', 'Goodness, what a weakling against the cold.'],
    tapMotions: ['act_ikaru', 'act_doya', 'act_hohoemu'],
  },
  {
    id: 'ram_valentine01', name: 'Ram', outfit: 'Valentine\'s', initial: 'R', color: 0xff6b8b,
    quote: 'Accept This with Gratitude',
    greetLines: ['Accept this with gratitude, Barusu.', 'They are Lord Roswaal\'s leftovers, however.'],
    tapLines: ['It isn\'t poisoned. ...Probably.', 'Hmph, of course it\'s delicious.', 'These are Ram\'s handmade chocolates. Bow down and prostrate yourself.'],
    tapMotions: ['act_doya', 'act_egao', 'act_ikaru'],
  },
  {
    id: 'ram_quest01', name: 'Ram', outfit: 'Hero', initial: 'R', color: 0xff6b8b,
    quote: 'Journey to Defeat the Demon Lord',
    greetLines: ['A journey to defeat the Demon Lord. Don\'t drag Ram down.', 'No enemy can stand before Sage Ram.'],
    tapLines: ['One hit of my magic is all it takes.', 'Barusu, stick to carrying the luggage.', 'Let me hurry up and get on with our adventure.'],
    tapMotions: ['act_doya', 'act_ikaru', 'act_egao'],
  },
  { id: 'ram_hood01', card: 11102001, name: 'Ram', outfit: 'Eliminate the Intruder', initial: 'R', color: 0xff6b8b, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },
  { id: 'ram_chocolatier01', card: 11109001, name: 'Ram', outfit: 'Big Sister\'s Recommended Sweets', initial: 'R', color: 0xff6b8b, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },
  { id: 'ram_2ndidle01', card: 11112001, name: 'Ram', outfit: 'Red Demon Rock \'n\' Roll', initial: 'R', color: 0xff6b8b, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },
  { id: 'ram_sports01', card: 11113001, name: 'Ram', outfit: 'Feisty Cheerleader', initial: 'R', color: 0xff6b8b, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },
  { id: 'ram_amusementpark01', card: 11114001, name: 'Ram', outfit: 'Screaming Coaster', initial: 'R', color: 0xff6b8b, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },
  { id: 'ram_magical01', card: 11115001, name: 'Ram', outfit: 'Magical Girl Red Lime', initial: 'R', color: 0xff6b8b, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },

  // --- Subaru ---
  {
    id: 'subaru01', name: 'Subaru', outfit: 'Tracksuit', initial: 'S', color: 0xf59e0b,
    quote: 'My name is Natsuki Subaru!',
    greetLines: ['My name is Natsuki Subaru! Ignorant, penniless, and invincible!', 'Yo! I\'ve been waiting for ya!', 'Victory! Let\'s give it our all today, too!'],
    tapLines: ['Woah! What was that all of a sudden?!', 'Heh, you can count on me all you want!', 'Refusing to give up is my only redeeming quality!', 'Emilia-tan is seriously an angel! EMT!', 'Quit poking me! That tickles!', 'I\'ll start over as many times as it takes!'],
    tapMotions: ['act_bikkuri', 'act_egao', 'act_doya', 'act_hohoemu'],
  },
  {
    id: 'subaru_butler01', name: 'Subaru', outfit: 'Butler Outfit', initial: 'S', color: 0xf59e0b,
    quote: 'Manservant Natsuki Subaru, at your service!',
    greetLines: ['Roswaal Manor manservant, Natsuki Subaru! Looking sharp, right?', 'Welcome home, my lady! ...Just kidding!'],
    tapLines: ['Cleaning, laundry—leave it all to me!', 'This butler outfit is surprisingly easy to move around in.', 'Heh-heh, suits me, right?'],
    tapMotions: ['act_doya', 'act_egao', 'act_bikkuri'],
  },
  {
    id: 'subaru_gown01', name: 'Subaru', outfit: 'Gown', initial: 'S', color: 0xf59e0b,
    quote: 'Looking elegant in this gown.',
    greetLines: ['Getting a taste of nobility! What do you think?', 'Just enjoying an elegant morning moment.'],
    tapLines: ['Heh, I\'m giving off a real high-society aura, aren\'t I?', 'Guess I\'ll sip some coffee like a true aristocrat.', 'The man who rocks the gown, Natsuki Subaru!'],
    tapMotions: ['act_doya', 'act_egao', 'act_hohoemu'],
  },
  {
    id: 'subaru_winter01', name: 'Subaru', outfit: 'Winter Clothes', initial: 'S', color: 0xf59e0b,
    quote: 'Thrilling Snow Festival!',
    greetLines: ['It\'s the Thrilling Snow Festival! Let\'s have a snowball fight!', 'All bundled up! Maybe I\'ll build an igloo!'],
    tapLines: ['Take this snowball! ...Ah, cold!', 'I\'m gonna make a snow sculpture of Emilia-tan!', 'Moving around is the best way to stay warm!'],
    tapMotions: ['act_egao', 'act_doya', 'act_bikkuri'],
  },
  {
    id: 'subaru_shirt01', name: 'Subaru', outfit: 'White Shirt', initial: 'S', color: 0xf59e0b,
    quote: 'Casual clothes are the most relaxing.',
    greetLines: ['Yo! Nice weather again today!', 'Just wearing a shirt is the most comfortable.'],
    tapLines: ['Whoa, a shoulder massage is always welcome!', 'Heh-heh, let me give it my all today too!', 'Casual everyday life is the real treasure.'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri'],
  },
  {
    id: 'subaru_tshirt01', name: 'Subaru', outfit: 'T-Shirt', initial: 'S', color: 0xf59e0b,
    quote: 'Summer really calls for T-shirts!',
    greetLines: ['It\'s summer! T-shirts! Natsuki Subaru!', 'Let me beat the heat and do my best!'],
    tapLines: ['Should we go smash some watermelons?', 'Treat me to ice cream~!', 'This T-shirt was a favorite of mine back in my original world.'],
    tapMotions: ['act_egao', 'act_bikkuri', 'act_doya'],
  },
  {
    id: 'subaru_robe01', name: 'Subaru', outfit: 'Robe', initial: 'S', color: 0xf59e0b,
    quote: 'It\'s Subaru in a suspicious robe!',
    greetLines: ['Kukuku... The suspicious mage Subaru makes his entrance!', 'This robe is perfect for stealth ops, right?'],
    tapLines: ['You won\'t uncover my true identity that easily!', 'I\'m not suspicious! It\'s me, it\'s me!', 'Pulling the hood low really sets the mood.'],
    tapMotions: ['act_doya', 'act_bikkuri', 'act_egao'],
  },
  {
    id: 'subaru_after20y01', name: 'Subaru', outfit: '20 Years Later', initial: 'S', color: 0xf59e0b,
    quote: 'Avenger of Twenty Years',
    greetLines: ['An avenger twenty years in the making... My fight isn\'t over.', 'Did you come to gather the fragments of memory?'],
    tapLines: ['I can\'t afford to say naive things anymore.', 'What was lost will never return...', 'Still, I have no choice but to move forward.'],
    tapMotions: ['act_ikaru', 'act_unazuku', 'act_tameiki'],
  },
  { id: 'subaru_quest01', card: 10307001, name: 'Subaru', outfit: 'Uncontrollable Playfulness', initial: 'S', color: 0xf59e0b, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },

  // --- Beatrice ---
  {
    id: 'beatrice01', name: 'Beatrice', outfit: 'Dress', initial: 'B', color: 0xf472b6,
    quote: 'Protecting the Forbidden Library is Betty\'s contract, in fact.',
    greetLines: ['What business do you have in the Forbidden Library, human?', 'Hmph, it\'s not as if Betty was waiting for you, I suppose.', 'Don\'t go waltzing into Betty\'s room so casually, I suppose.'],
    tapLines: ['D-Don\'t touch Betty so familiarly!', 'B-Betty doesn\'t have time to waste on the likes of you, I suppose!', 'Patting my head... You\'ve got some nerve, I suppose.', '...I might consider staying by your side, I suppose.', 'Hmph. I might allow you to pat me a bit more, I suppose.'],
    tapMotions: ['act_gununu', 'act_ikaru', 'act_egao', 'act_hohoemu'],
  },
  {
    id: 'beatrice_mizugi01', name: 'Beatrice', outfit: 'Swimsuit', initial: 'B', color: 0xf472b6,
    quote: 'The Forbidden Library by the Water, I suppose.',
    greetLines: ['The Forbidden Library by the water, I suppose. I don\'t care much for getting wet, in fact.', 'I have an inner tube, so there is no need to worry, I suppose.'],
    tapLines: ['Don\'t point that water gun at me, in fact!', 'Hmph, are you mesmerized by Betty\'s swimsuit, I wonder?', 'I\'ll be reading under my parasol, in fact.'],
    tapMotions: ['act_gununu', 'act_egao', 'act_hohoemu'],
  },
  {
    id: 'beatrice_halloween01', name: 'Beatrice', outfit: 'Halloween', initial: 'B', color: 0xf472b6,
    quote: 'Give me a treat or I\'ll play a trick on you, I suppose!',
    greetLines: ['Trick or treat, I suppose! Hand over the sweets, in fact!', 'My Halloween costume is absolute perfection, in fact.'],
    tapLines: ['I demand pumpkin sweets, I suppose!', 'If you don\'t want to be pranked, pat my head, in fact.', 'Hmph, Betty is far scarier than any ghost, in fact!'],
    tapMotions: ['act_egao', 'act_doya', 'act_gununu'],
  },
  {
    id: 'beatrice_xmas01', name: 'Beatrice', outfit: 'Christmas', initial: 'B', color: 0xf472b6,
    quote: 'Holy Night Attire, in fact.',
    greetLines: ['Merry Christmas, I suppose. It\'s freezing out, in fact.', 'Is there a present for Betty too, I wonder...?'],
    tapLines: ['In front of the fireplace is Betty\'s special spot, in fact.', 'Hmph, I suppose I wouldn\'t mind accepting a present from you.', 'I shall spend this holy night with you, in fact.'],
    tapMotions: ['act_hohoemu', 'act_egao', 'act_gununu'],
  },
  {
    id: 'beatrice_amusementpark01', name: 'Beatrice', outfit: 'Amusement Park', initial: 'B', color: 0xf472b6,
    quote: 'What a lively place, I suppose.',
    greetLines: ['What a lively place, I suppose. I\'ll hold your hand so you don\'t get lost, in fact.', 'I might want to try riding the Ferris wheel, I suppose...'],
    tapLines: ['Wha—I do not like roller coasters, in fact!', 'I wouldn\'t mind riding the merry-go-round, I suppose.', 'Hmph, I must admit I enjoyed myself, in fact!'],
    tapMotions: ['act_bikkuri', 'act_egao', 'act_hohoemu'],
  },
  {
    id: 'beatrice_quest01', name: 'Beatrice', outfit: 'Hero', initial: 'B', color: 0xf472b6,
    quote: 'The Great Mage Betty, in fact.',
    greetLines: ['I\'ll show off the magical power of the Great Mage Betty, I suppose!', 'A single Minya will knock down any demon king in an instant, in fact!'],
    tapLines: ['You had best tremble before Betty\'s Yin Magic, I suppose!', 'Hmph, I\'ll protect you as well, in fact.', 'You may rely on me, I suppose!'],
    tapMotions: ['act_doya', 'act_egao', 'act_unazuku'],
  },
  { id: 'beatrice_after20y01', card: 11305001, name: 'Beatrice', outfit: 'Left Behind', initial: 'B', color: 0xf472b6, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },
  { id: 'beatrice_2ndidle01', card: 11307001, name: 'Beatrice', outfit: 'With Soap Bubbles', initial: 'B', color: 0xf472b6, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },

  // --- Felt ---
  {
    id: 'felt01', name: 'Felt', outfit: 'Default', initial: 'F', color: 0xfacc15,
    quote: 'My thieving skills are number one in the capital!',
    greetLines: ['Yo! You need somethin\' from me?', 'My thieving skills are pretty famous around the capital, ya know?', 'I was gettin\' bored anyway, let\'s head out somewhere!'],
    tapLines: ['Whoa! Don\'t just go touchin\' me out of nowhere!', 'Heh, nobody can beat me when it comes to speed!', 'I\'m gonna tell Old Man Rom on you!', 'Tease me and you\'re gonna regret it, got it?'],
    tapMotions: ['act_bikkuri', 'act_egao', 'act_hohoemu', 'act_ikaru'],
  },
  {
    id: 'felt_dress01', name: 'Felt', outfit: 'Dress', initial: 'F', color: 0xfacc15,
    quote: 'These clothes are suffocating, but I\'ll make it work!',
    greetLines: ['Royal Selection or whatever, I\'m gonna tear it all down!', 'Man, these clothes are so hard to move around in.'],
    tapLines: ['Even in a dress, I\'m still me!', 'That Reinhard guy totally throws off my rhythm...', 'Heh, I\'ll snatch the throne that rightfully belongs to me!'],
    tapMotions: ['act_ikaru', 'act_egao', 'act_doya'],
  },
  {
    id: 'felt_newyear01', name: 'Felt', outfit: 'New Year\'s Greeting', initial: 'F', color: 0xfacc15,
    quote: 'It\'s time to celebrate the New Year!',
    greetLines: ['Happy New Year! Give me some New Year\'s money, alright?', 'This festive mood ain\'t half bad!'],
    tapLines: ['Wanna play hanetsuki? If you lose, I get to draw on your face with ink!', 'I ate way too many rice cakes, I\'m stuffed~', 'I\'m gonna cause a storm this year too!'],
    tapMotions: ['act_egao', 'act_doya', 'act_hohoemu'],
  },
  {
    id: 'felt_beast01', name: 'Felt', outfit: 'Beast Ears', initial: 'F', color: 0xfacc15,
    quote: 'Rawr! Suits me, doesn\'t it?',
    greetLines: ['Rawr! It\'s me, beast-eared Lady Felt!', 'I\'ve sharpened my claws, so I\'ll scratch ya!'],
    tapLines: ['Don\'t touch my ears! They twitch when you do!', 'Heh-heh, my agility\'s doubled!', 'I won\'t let my prey get away!'],
    tapMotions: ['act_egao', 'act_bikkuri', 'act_doya'],
  },
  {
    id: 'felt_tigeryear01', name: 'Felt', outfit: 'Tiger-Eared Maid', initial: 'F', color: 0xfacc15,
    quote: 'Time for tiger-eared maid service!',
    greetLines: ['Time for tiger-eared maid service!... Like hell that\'s my style!', 'This was Reinhard\'s idea, wasn\'t it?! Geez!'],
    tapLines: ['I just gotta pour the tea, right?! Tea!', 'Step on my tail and you\'ll regret it!', 'Heh, even dressed like this, I\'m still great at stealing!'],
    tapMotions: ['act_ikaru', 'act_egao', 'act_bikkuri'],
  },
  {
    id: 'felt_2022swimsuit01', name: 'Felt', outfit: 'Swimsuit', initial: 'F', color: 0xfacc15,
    quote: 'Fun at the Beach!',
    greetLines: ['It\'s the ocean! All-you-can-swim time!', 'A dash race on the sand? I won\'t lose!'],
    tapLines: ['Gliding right over the waves!', 'Splash attack! Heh-heh!', 'Summer is the best!'],
    tapMotions: ['act_egao', 'act_bikkuri', 'act_hohoemu'],
  },
  {
    id: 'felt_sports01', name: 'Felt', outfit: 'Baseball Girl', initial: 'F', color: 0xfacc15,
    quote: 'The fleet-footed baseball girl is here!',
    greetLines: ['Play ball! It\'s Lady Felt, the stolen base king!', 'I can catch up to any hit!'],
    tapLines: ['I\'m gonna hit a home run!', 'Base running? I\'ll do it in a flash!', 'Heh-heh, nice catch!'],
    tapMotions: ['act_doya', 'act_egao', 'act_unazuku'],
  },
  { id: 'felt_girl_festival01', card: 10207001, name: 'Felt', outfit: 'A Modest Hina Doll Today', initial: 'F', color: 0xfacc15, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },

  // --- Reinhard ---
  {
    id: 'reinhard01', name: 'Reinhard', outfit: 'Royal Guard Knight', initial: 'R', color: 0xef4444,
    quote: '\'Sword Saint\' Reinhard van Astrea',
    greetLines: ['From the Lineage of the Sword Saint, Reinhard van Astrea', 'If I can be of help to you, I would be glad to.', 'I pray that today will be a wonderful day for you.'],
    tapLines: ['Did you need something from me?', 'If it\'s your request, I will gladly accept.', 'Fufu, that tickles.', 'If you\'re ever in trouble, please feel free to tell me anytime.'],
    tapMotions: ['act_bikkuri', 'act_egao', 'act_hohoemu', 'act_unazuku'],
  },
  {
    id: 'reinhard_formal01', name: 'Reinhard', outfit: 'Ceremonial Uniform', initial: 'R', color: 0xef4444,
    quote: 'Bearing the Name of the Sword Saint',
    greetLines: ['I am wearing my ceremonial uniform.', 'I shall fulfill my duty as a knight.'],
    tapLines: ['It is my duty to protect you.', 'Fufu, perhaps I was a bit too formal?', 'Feel free to speak to me anytime.'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_unazuku'],
  },
  { id: 'reinhard_newyear01', card: 11203001, name: 'Reinhard', outfit: 'Swordsman of the New Year', initial: 'R', color: 0xef4444, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },
  { id: 'reinhard_tigeryear01', card: 11204001, name: 'Reinhard', outfit: 'Red-Haired Butler', initial: 'R', color: 0xef4444, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },
  { id: 'reinhard_sports01', card: 11205001, name: 'Reinhard', outfit: 'The Strongest in Baseball Too', initial: 'R', color: 0xef4444, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },
  { id: 'reinhard_idle01', card: 11206001, name: 'Reinhard', outfit: 'Star of the Year of the Rabbit', initial: 'R', color: 0xef4444, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },

  // --- Crusch ---
  {
    id: 'crusch01', name: 'Crusch', outfit: 'Male Attire', initial: 'C', color: 0x10b981,
    quote: 'Lies will not work on me.',
    greetLines: ['My name is Crusch Karsten.', 'Lies will not work on me.', 'Welcome back. Let us review today\'s schedule.'],
    tapLines: ['What is it all of a sudden? Do you have something to report?', 'I wouldn\'t call you impudent... but you did startle me a bit.', 'I shall simply walk the path I believe in.', 'Heh, there is never a dull moment with you.'],
    tapMotions: ['act_bikkuri', 'act_egao', 'act_unazuku', 'act_shinken'],
  },
  {
    id: 'crusch_armor01', name: 'Crusch', outfit: 'Full Armor', initial: 'C', color: 0x10b981,
    quote: 'The figure of a knight standing on the battlefield.',
    greetLines: ['My sword exists for the justice of the kingdom.', 'I am always prepared to stand on the battlefield.'],
    tapLines: ['I shall show you the force that fells a hundred with one blow.', 'I never neglect the maintenance of my weapons and armor.', 'I will protect your back.'],
    tapMotions: ['act_shinken', 'act_egao', 'act_unazuku'],
  },
  {
    id: 'crusch_dress01', name: 'Crusch', outfit: 'Dress', initial: 'C', color: 0x10b981,
    quote: 'Gorgeous White Butterfly',
    greetLines: ['Attire like this is fine once in a while.', 'One must not drop their guard, even at a banquet.'],
    tapLines: ['Fascinated by my dress? Heh, I am honored.', 'Ferris picked it out for me with great enthusiasm.', 'Would you care to dance with me?'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_unazuku'],
  },
  {
    id: 'crusch_kimono01', name: 'Crusch', outfit: 'Kimono', initial: 'C', color: 0x10b981,
    quote: 'Foreign attire is not bad either.',
    greetLines: ['This is foreign attire known as a kimono. It is quite profound.', 'It combines elegance with ease of movement.'],
    tapLines: ['Though the sash\'s knot is a bit tight.', 'It leaves me feeling dignified.', 'How does it look to your eyes, I wonder?'],
    tapMotions: ['act_hohoemu', 'act_egao', 'act_unazuku'],
  },
  {
    id: 'crusch_nemaki01', name: 'Crusch', outfit: 'Sleepwear', initial: 'C', color: 0x10b981,
    quote: 'A Moment of Rest',
    greetLines: ['Let us pause our duties and take a rest.', 'The quiet of the night sharpens the mind.'],
    tapLines: ['I cannot show myself being too defenseless...', 'Fufu, you should get some rest soon as well.', 'Let us make tomorrow another good day.'],
    tapMotions: ['act_hohoemu', 'act_egao', 'act_tameiki'],
  },
  {
    id: 'crusch_2022swimsuit01', name: 'Crusch', outfit: 'Swimsuit', initial: 'C', color: 0x10b981,
    quote: 'Feeling the sea breeze is quite pleasant.',
    greetLines: ['Feeling the sea breeze is quite pleasant.', 'Perhaps I should attempt long-distance swimming as part of my training.'],
    tapLines: ['Listening to the sound of the waves cleanses the soul.', 'Ferris gets far too excited, it\'s quite troublesome.', 'Would you like to swim with me as well?'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri'],
  },
  { id: 'crusch_girl_festival01', card: 12207001, name: 'Crusch', outfit: 'Sakon Cherry Blossom and the Empress Doll', initial: 'C', color: 0x10b981, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },

  // --- Ferris ---
  {
    id: 'ferris01', name: 'Ferris', outfit: 'Knight Uniform', initial: 'F', color: 0x38bdf8,
    quote: 'Feri-chan is here to welcome you~!',
    greetLines: ['Feri-chan is here to welcome you~!', 'I\'ll do my best for Crusch-sama all day today too, nya!', 'Welcome back~! Feri-chan was waiting for you~'],
    tapLines: ['Nya~n! That tickles, nya~!', 'Poking me like that is so perverted, nya!', 'Wanna try Feri-chan\'s healing magic?', 'Feri-chan belongs only to Crusch-sama, you know!'],
    tapMotions: ['act_egao', 'act_bikkuri', 'act_hohoemu'],
  },
  {
    id: 'ferris_dress01', name: 'Ferris', outfit: 'Dress', initial: 'F', color: 0x38bdf8,
    quote: 'I\'ll show you what a little devil can really do, nya!',
    greetLines: ['I\'ll show you what a little devil can really do, nya!', 'Entranced by cute Feri-chan?'],
    tapLines: ['Fufu~n, did your heart skip a beat?', 'You\'re head over heels for Feri-chan\'s charm, nya!', 'Crusch-sama complimented me too~'],
    tapMotions: ['act_egao', 'act_bikkuri', 'act_doya'],
  },
  {
    id: 'ferris_kimono01', name: 'Ferris', outfit: 'Kimono', initial: 'F', color: 0x38bdf8,
    quote: 'A glamorous Feri-chan, nya!',
    greetLines: ['Feri-chan in a kimono is super cute too, right?', 'A graceful welcome for you, nyan!'],
    tapLines: ['Fluttering my sleeves~ How is it, nya?', 'The sash is tied tight, so it really highlights my slender body, right?', 'Can I act spoiled with you, nya~?'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri'],
  },
  { id: 'ferris_after20y01', card: 11604001, name: 'Ferris', outfit: 'Healer of Oblivion', initial: 'F', color: 0x38bdf8, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },

  // --- Julius ---
  {
    id: 'julius01', name: 'Julius', outfit: 'Royal Guard Knight', initial: 'J', color: 0xa855f7,
    quote: 'The Finest of Knights, Julius Juukulius',
    greetLines: ['I am Julius Juukulius of the Royal Guard.', 'My friend, I welcome your safe return.', 'Upon my pride as a knight, I shall protect you.'],
    tapLines: ['How rude. You should not touch a knight so casually.', 'Heh, I don\'t dislike your frankness, though.', 'The spirits seem to be showing interest in you as well.', 'As the Finest Knight, I shall live up to your expectations.'],
    tapMotions: ['act_bikkuri', 'act_egao', 'act_hohoemu', 'act_unazuku'],
  },
  {
    id: 'julius_jersey01', name: 'Julius', outfit: 'Tracksuit', initial: 'J', color: 0xa855f7,
    quote: 'I\'ve borrowed attire from another world.',
    greetLines: ['This is a tracksuit I borrowed from Subaru. It is surprisingly comfortable.', 'Let us remove our knightly armor and take a moment to unwind.'],
    tapLines: ['Heh. Does it not suit me?', 'As athletic wear, its functionality is truly magnificent.', 'We all need time to relax and unbend now and then.'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_unazuku'],
  },
  {
    id: 'julius_mantleoff01', name: 'Julius', outfit: 'No Cloak', initial: 'J', color: 0xa855f7,
    quote: 'Taking on missions in lighter attire.',
    greetLines: ['I shall remove my cloak and execute my duties in light armor.', 'My sword remains as sharp and unclouded as ever.'],
    tapLines: ['Agility is paramount for swift swordsmanship.', 'Spirits of the six elements, lend me your strength!', 'I take pride in walking alongside you.'],
    tapMotions: ['act_unazuku', 'act_egao', 'act_hohoemu'],
  },
  {
    id: 'julius_chocolatier01', name: 'Julius', outfit: 'Chocolatier', initial: 'J', color: 0xa855f7,
    quote: 'Allow me to deliver this token of my heartfelt appreciation.',
    greetLines: ['I am Chocolatier Julius. Allow me to offer you a sweet, blissful moment.', 'These chocolates were crafted with all my heart.'],
    tapLines: ['I hope they suit your taste.', 'Heh, being enveloped in such a sweet scent isn\'t so bad.', 'Have a bite, my friend.'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_doya'],
  },
  { id: 'julius_kimono01', card: 12002001, name: 'Julius', outfit: 'Among flowers, the cherry blossom; among men, the knight.', initial: 'J', color: 0xa855f7, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },

  // --- Anastasia ---
  {
    id: 'anastasia01', name: 'Anastasia', outfit: 'Casual', initial: 'A', color: 0xc084fc,
    quote: 'Ambition of the Company President!',
    greetLines: ['I\'m Anastasia Hoshin. Nice to meet ya.', 'Ooh, I smell a juicy business opportunity!', 'Welcome back! Let\'s make a killing again today!'],
    tapLines: ['What\'s up? Bringin\' me a business proposal?', 'Touchin\' me for free? You\'ve got some nerve.', 'I\'m greedy, so I\'m gonna get every single thing I want!', 'Heheh, talkin\' with you never gets old.'],
    tapMotions: ['act_egao', 'act_bikkuri', 'act_hohoemu', 'act_unazuku'],
  },
  {
    id: 'anastasia_dress01', name: 'Anastasia', outfit: 'Dress', initial: 'A', color: 0xc084fc,
    quote: 'Bring gifts to a party!',
    greetLines: ['Always bring gifts to a party. That\'s basic merchant etiquette!', 'This dress is pretty finely tailored, don\'tcha think?'],
    tapLines: ['High society\'s a battlefield too. Gotta bring my A-game!', 'I\'m countin\' on you to escort me, okay?', 'Heheh, I won\'t lose when it comes to elegance either!'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_doya'],
  },
  {
    id: 'anastasia_kimono01', name: 'Anastasia', outfit: 'Kimono', initial: 'A', color: 0xc084fc,
    quote: 'Refined Kararagi-style Attire',
    greetLines: ['It\'s a Kararagi-style kimono. Elegant and full of charm, right?', 'Let\'s go pray for prosperous business!'],
    tapLines: ['I\'ll seal the deal with just a wave of my sleeve!', 'Heheh, looks good on me, doesn\'t it?', 'I feel like grabbin\' a cup of tea with you.'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_unazuku'],
  },
  {
    id: 'anastasia_chocolatier01', name: 'Anastasia', outfit: 'Chocolatier', initial: 'A', color: 0xc084fc,
    quote: 'Time for a sweet business deal!',
    greetLines: ['My special chocolates are ready!', 'A sweet deal makes everyone happy!'],
    tapLines: ['Take one bite and you\'ll be hooked for good!', 'Costs and profit margins are all calculated to perfection!', 'I\'ll throw in a special bonus just for you.'],
    tapMotions: ['act_egao', 'act_doya', 'act_hohoemu'],
  },
  {
    id: 'anastasia_2022swimsuit01', name: 'Anastasia', outfit: 'Swimsuit', initial: 'A', color: 0xc084fc,
    quote: 'I won\'t miss a business opportunity, even at the beach!',
    greetLines: ['I won\'t miss a business opportunity at the beach either!', 'Care for a parasol and some cold juice?'],
    tapLines: ['Kickin\' back listening to the waves is pretty nice too.', 'Heheh, captivated by my swimsuit?', 'We\'re gonna rake in the big bucks over summer break, too~!'],
    tapMotions: ['act_egao', 'act_bikkuri', 'act_hohoemu'],
  },

  // --- Priscilla ---
  {
    id: 'priscilla01', name: 'Priscilla', outfit: 'Dress', initial: 'P', color: 0xe11d48,
    quote: 'My name is Priscilla Barielle.',
    greetLines: ['My name is Priscilla Barielle. Bow before me.', 'Do not bore me, you common fool.', 'This world is constructed solely for my convenience.'],
    tapLines: ['Insolent fool. Who gave you permission to touch me?', 'Hmph. Do you wish to displease me?', 'Entertain me, and I shall grant you a reward.', 'Did my beauty make your head spin?'],
    tapMotions: ['act_ikaru', 'act_egao', 'act_bikkuri', 'act_doya'],
  },
  {
    id: 'priscilla_dress01', name: 'Priscilla', outfit: 'Banquet Attire', initial: 'P', color: 0xe11d48,
    quote: 'Let us enjoy this elegant banquet.',
    greetLines: ['The banquet begins. Revel in the fine wine.', 'My radiance illuminates all.'],
    tapLines: ['Can you feel my gaze from behind my fan?', 'Fufu, this should serve to stave off my boredom.', 'I shall grant you the honor of taking my hand.'],
    tapMotions: ['act_egao', 'act_doya', 'act_hohoemu'],
  },
  {
    id: 'priscilla_queen01', name: 'Priscilla', outfit: 'Crown', initial: 'P', color: 0xe11d48,
    quote: 'That I become king is an absolute certainty.',
    greetLines: ['A crown is merely an accessory to my beauty.', 'I shall paint Lugunica in my own colors.'],
    tapLines: ['My subjects, work yourselves diligently.', 'Hmph. Serving me is your greatest happiness.', 'You would do well to worship me as I walk the path of supremacy.'],
    tapMotions: ['act_doya', 'act_egao', 'act_ikaru'],
  },
  {
    id: 'priscilla_halloween01', name: 'Priscilla', outfit: 'Halloween', initial: 'P', color: 0xe11d48,
    quote: 'Such foolish pranks bore me.',
    greetLines: ['It seems the veil of night has fallen.', 'Monsters and evil spirits burn to ash with a single glance from me.'],
    tapLines: ['Try pranking me and I will have your head.', 'Forget sweets—pledge your loyalty to me.', 'Fufu, the night moon shines to illuminate me.'],
    tapMotions: ['act_doya', 'act_ikaru', 'act_egao'],
  },
  {
    id: 'priscilla_2022swimsuit01', name: 'Priscilla', outfit: 'Swimsuit', initial: 'P', color: 0xe11d48,
    quote: 'Gaze upon me as I bathe in the sunlight.',
    greetLines: ['Even the Sun God sings my praises.', 'Even the vast ocean is nothing more than my garden.'],
    tapLines: ['The sunlight could never burn my skin.', 'Heh. So captivated you are rendered speechless?', 'A pleasant breeze is blowing.'],
    tapMotions: ['act_doya', 'act_egao', 'act_hohoemu'],
  },
  { id: 'priscilla_nemaki01', card: 12702001, name: 'Priscilla', outfit: 'Midnight Temptation', initial: 'P', color: 0xe11d48, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },
  { id: 'priscilla_xmas01', card: 12703001, name: 'Priscilla', outfit: 'Holy Night Attire', initial: 'P', color: 0xe11d48, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },

  // --- Al ---
  {
    id: 'al01', name: 'Al', outfit: 'Default', initial: 'A', color: 0x64748b,
    quote: 'I\'m Al, the one-armed wanderer.',
    greetLines: ['Yo, bro! Glad to see you\'re safe and sound.', 'Need something from this old timer?', 'Gotta make sure I don\'t get on the Princess\'s bad side.'],
    tapLines: ['Whoa, poking an old guy isn\'t gonna net you anything, ya know?', 'Let\'s take it easy, bro.', 'You can\'t see my expression through this helmet, huh?', 'Good grief, talk about a slave driver.'],
    tapMotions: ['act_bikkuri', 'act_egao', 'act_unazuku', 'act_nayamu'],
  },

  // --- Otto ---
  {
    id: 'otto01', name: 'Otto', outfit: 'Traveling Merchant', initial: 'O', color: 0x94a3b8,
    quote: 'I\'m Otto Suwen, the traveling merchant!',
    greetLines: ['My name is Otto Suwen!', 'Ah, welcome back! I\'m so glad you\'re safe!', 'I hope we can do good business today as well!'],
    tapLines: ['W-Whoa! What was that all of a sudden?!', 'I\'m not an internal affairs officer slash handyman, you know?!', 'Just so you know, you can\'t buy on credit with me!', 'I have a bad feeling Subaru-san is about to drag me into trouble again...'],
    tapMotions: ['act_bikkuri', 'act_egao', 'act_kyouhu', 'act_nayamu'],
  },

  // --- Roswaal ---
  {
    id: 'roswaal01', name: 'Roswaal', outfit: 'Jester Outfit', initial: 'R', color: 0x7c3aed,
    quote: 'I am Margrave Roswaal L Mathers~.',
    greetLines: ['Welcooome, welcooome back~.', 'I am the Margrave of Mathers, Roswaal L Mathers~.', 'What sort of tale will you weave, I wonde~r?'],
    tapLines: ['Well, well~, aren\'t we being familiar~?', 'Are you trying to test me, I wonde~r?', 'Everything goes accordi~ng to my Gospel~.', 'My, that tickles quite a bit~.'],
    tapMotions: ['act_bikkuri', 'act_egao', 'act_unazuku', 'act_nayamu'],
  },
  {
    id: 'roswaal_formal01', name: 'Roswaal', outfit: 'Ceremonial Uniform', initial: 'R', color: 0x7c3aed,
    quote: 'Dressing formally once in a while is nice, too~.',
    greetLines: ['Ceremonial formalwear~. Does it suit me, I wonde~r?', 'Now then, shall we begin our meet〜ing?'],
    tapLines: ['Heh-heh〜, is it refreshing to see me without my clown makeup〜?', 'My policy will never wa〜ver.', 'I\'m counting on you, my frien〜d.'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_unazuku'],
  },
  { id: 'roswaal_halloween01', card: 11503001, name: 'Roswaal', outfit: 'Vampire of the Moonlit Night', initial: 'R', color: 0x7c3aed, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },
  { id: 'roswaal_quest01', card: 11504001, name: 'Roswaal', outfit: 'Karma of the Demon Lord', initial: 'R', color: 0x7c3aed, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },

  // --- Pack ---
  {
    id: 'pack01', name: 'Puck', outfit: 'Great Spirit', initial: 'P', color: 0x93c5fd,
    quote: 'My name is Puck. I\'m a Great Spirit.',
    greetLines: ['My name is Puck. I\'m like a father to Lia.', 'Hey there! Take good care of Lia today too, okay?', 'I can only stay active from morning until evening, you see〜'],
    tapLines: ['Heh-heh, isn\'t my fur top-notch?', 'If you make Lia cry, I won\'t go easy on you, got it?', 'Wanna squish my paw pads?', 'Mmm, right there... that feels pretty good.'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_kangaeru'],
  },
  {
    id: 'pack_costume01', name: 'Puck', outfit: 'Outfit', initial: 'P', color: 0x93c5fd,
    quote: 'I dressed up a bit!',
    greetLines: ['Lia picked out this outfit for me! Cute, isn\'t it?', 'The stylish Great Spirit has arrived!'],
    tapLines: ['Does the bow tie look sharp on me?', 'Heh-heh, you can pet me if you like.', 'Lia\'s smile is my happiness.'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_doya'],
  },
  {
    id: 'pack_xmas01', name: 'Puck', outfit: 'Christmas', initial: 'P', color: 0x93c5fd,
    quote: 'Merry Christmas!',
    greetLines: ['Merry Christmas! Santa Puck is here!', 'Let\'s deliver presents to all the good children.'],
    tapLines: ['Though pulling the sleigh is the reindeer\'s job!', 'I gotta give Lia a wonderful present!', 'Come on, let me eat some cake!'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri'],
  },

  // --- Petra ---
  {
    id: 'petra01', name: 'Petra', outfit: 'Village Girl', initial: 'P', color: 0xfb7185,
    quote: 'I\'m Petra, the prettiest girl in the village!',
    greetLines: ['Welcome back, Subaru-sama!', 'I\'m Petra, the prettiest girl in the village!', 'I\'ll do my best to help out today, too!'],
    tapLines: ['Ehehe, are you going to pat my head?', 'Don\'t treat me like a kid anymore〜!', 'I\'ll go brew some tea for you, Subaru-sama!', 'Petra wants to be more and more useful!'],
    tapMotions: ['act_egao', 'act_bikkuri', 'act_hohoemu'],
  },
  {
    id: 'petra_maid01', name: 'Petra', outfit: 'Maid Outfit', initial: 'P', color: 0xfb7185,
    quote: 'I\'ll do my best as an apprentice maid!',
    greetLines: ['I\'m Petra, an apprentice maid at Roswaal Manor!', 'I\'ll follow the example of Rem-sama and Ram-sama and work hard at cleaning!'],
    tapLines: ['I made the whole manor squeaky clean!', 'Hehe, does the maid outfit suit me?', 'Leave taking care of Subaru-sama to Petra!'],
    tapMotions: ['act_egao', 'act_doya', 'act_hohoemu'],
  },
  {
    id: 'petra_xmas01', name: 'Petra', outfit: 'Christmas', initial: 'P', color: 0xfb7185,
    quote: 'I\'m Santa\'s helper!',
    greetLines: ['Merry Christmas, Subaru-sama!', 'We put up the Christmas decorations together!'],
    tapLines: ['I hope they like their present!', 'Ehehe, it\'s starting to snow!', 'I\'m so happy I get to spend time with you, Subaru-sama!'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri'],
  },
  { id: 'petra_valentine01', card: 13103001, name: 'Petra', outfit: 'Happy Valentine\'s', initial: 'P', color: 0xfb7185, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },

  // --- Wilhelm ---
  {
    id: 'wilhelm01', name: 'Wilhelm', outfit: 'Butler', initial: 'W', color: 0x475569,
    quote: 'Dignity of an Old Swordsman',
    greetLines: ['I am Wilhelm van Astrea, a butler in the service of Lady Crusch.', 'I am merely an old man who has lived by the sword, and been kept alive by it.', 'I have been waiting for your return.'],
    tapLines: ['Do you have business with this old man?', 'The memory of my wife, Thearesia, remains in my heart even now...', 'There is no end to the way of the sword.', 'Hmm. I pray the fruits of your training bear fruit.'],
    tapMotions: ['act_unazuku', 'act_egao', 'act_tameiki'],
  },
  {
    id: 'wilhelm_young01', name: 'Wilhelm', outfit: 'Youth', initial: 'W', color: 0x475569,
    quote: 'Young Sword Demon, Becoming a Single Blade',
    greetLines: ['I am Wilhelm. Swinging a sword is all I know.', 'I\'ll cut down anyone who stands in my way.'],
    tapLines: ['I\'ve no intention of playing nice with you.', 'If you want to test your skill with a blade, I\'ll take you on.', '...Thelesia, why do you look at flowers?'],
    tapMotions: ['act_ikaru', 'act_shinken', 'act_unazuku'],
  },
  {
    id: 'wilhelm_weapon02', name: 'Wilhelm', outfit: 'Unsheathed Blade', initial: 'W', color: 0x475569,
    quote: 'Take the brunt of my blade!',
    greetLines: ['Upon my sword, I shall protect my master.', 'There is no hesitation in my blade.'],
    tapLines: ['The strike against the White Whale is carved into my very soul.', 'Until I avenge my wife, I shall not fall.', 'Feel the intensity of this honed blade.'],
    tapMotions: ['act_shinken', 'act_unazuku', 'act_sakebu'],
  },
  { id: 'wilhelm_kenkibanka01', card: 12104001, name: 'Wilhelm', outfit: 'The Sword Demon Confronting the Past', initial: 'W', color: 0x475569, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },

  // --- Theresia ---
  {
    id: 'theresia01', name: 'Theresia', outfit: 'Sword Saint', initial: 'T', color: 0xf43f5e,
    quote: 'Thelesia, the Sword Saint who detests the sword.',
    greetLines: ['My name is Thelesia. Thelesia van Astrea, the Sword Saint.', 'I love looking at flowers. Do you like flowers?', 'I swing my sword to protect the ones I care about...'],
    tapLines: ['Fufu, what gentle hands.', 'Shall we try making flower crowns together?', 'I don\'t like swords... but there are people I want to protect.', 'My only wish is for you to stay safe.'],
    tapMotions: ['act_hohoemu', 'act_egao', 'act_bikkuri', 'act_unazuku'],
  },
  {
    id: 'theresia_wedding01', name: 'Theresia', outfit: 'Shiromuku', initial: 'T', color: 0xf43f5e,
    quote: 'Shiromuku Bride',
    greetLines: ['A pure white bridal gown dedicated to Wilhelm.', 'I have sworn an oath to walk together for the rest of my life.'],
    tapLines: ['I am so happy to be watched over by you.', 'Fufu, it\'s a little embarrassing.', 'May this happiness last forever...'],
    tapMotions: ['act_hohoemu', 'act_egao', 'act_bikkuri'],
  },
  {
    id: 'theresia_armor01', name: 'Theresia', outfit: 'Full Armor', initial: 'T', color: 0xf43f5e,
    quote: 'Upon the Sword of Astrea',
    greetLines: ['To protect the kingdom, I will fulfill my duty as the Sword Saint.', 'The time has come when I must take up the sword.'],
    tapLines: ['The Dragon Sword Reid is glowing...', 'I will do everything in my power.', 'Let us proceed without fear.'],
    tapMotions: ['act_shinken', 'act_egao', 'act_unazuku'],
  },
  { id: 'theresia_halloween', card: 12504001, name: 'Theresia', outfit: 'Bashful Little Devil', initial: 'T', color: 0xf43f5e, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },
  { id: 'theresia_xmas01', card: 12505001, name: 'Theresia', outfit: 'A Heartfelt Gift', initial: 'T', color: 0xf43f5e, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },

  // --- Ricardo, Mimi, Hetaro, Tibby ---
  {
    id: 'ricardo01', name: 'Ricardo', outfit: 'Mercenary', initial: 'R', color: 0xb45309,
    quote: 'I\'m Ricardo, captain of the Iron Fang!',
    greetLines: ['Gahahaha! It\'s the captain of the Iron Fang, Lord Ricardo!', 'Don\'t you worry, I\'ll protect ya!'],
    tapLines: ['Let\'s go all out and have a blast!', 'Oh? Give me a shoulder rub, will ya?', 'If it\'s a request from the lady, I\'ll answer it with my life!'],
    tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'],
  },
  {
    id: 'mimi01', name: 'Mimi', outfit: 'Mercenary', initial: 'M', color: 0xf97316,
    quote: 'I\'m Mimi~! I\'m hungry~!',
    greetLines: ['I\'m Mimi~! I\'m hungry~! Give me something to eat!', 'Yay! You\'re back~! Let\'s play, let\'s play!'],
    tapLines: ['Ehehe~! Pet me more~!', 'Mimi is super strong, you know! Rawr!', 'Take me out to eat something tasty!'],
    tapMotions: ['act_egao', 'act_bikkuri', 'act_hohoemu'],
  },
  {
    id: 'mimi_after20y01', name: 'Mimi', outfit: '20 Years Later', initial: 'M', color: 0xf97316,
    quote: 'I\'m all grown up Mimi!',
    greetLines: ['I\'m all grown up Mimi! I got pretty, didn\'t I?', 'Full of energy as always, nya!'],
    tapLines: ['Hehe, are you gonna pat my head? Yay!', 'Just like always, I\'ll protect everyone!', 'Treat me to a delicious meal!'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri'],
  },
  {
    id: 'mimi_musha01', name: 'Mimi', outfit: 'Samurai Armor', initial: 'M', color: 0xf97316,
    quote: 'Doesn\'t Mimi look cool in her samurai armor?',
    greetLines: ['It\'s Mimi in samurai armor! Off to battle, nya!', 'The helmet\'s a bit heavy, but Mimi won\'t lose!'],
    tapLines: ['Ei-ei-oh! That\'s a victory battle cry~!', 'Think you can dodge Mimi\'s blade, nya?', 'Heheh, cool, right?'],
    tapMotions: ['act_egao', 'act_doya', 'act_bikkuri'],
  },
  { id: 'mimi_halloween01', card: 11703001, name: 'Mimi', outfit: 'Hungry Little Red Riding Hood', initial: 'M', color: 0xf97316, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },
  {
    id: 'hetaro01', name: 'Hetaro', outfit: 'Mercenary', initial: 'H', color: 0xeab308,
    quote: 'I\'m Hetaro, here to support my sister.',
    greetLines: ['I\'m Hetaro, here to support my sister! Nice to meet you!', 'Big Sister Mimi isn\'t causing you trouble, is she...?'],
    tapLines: ['Whoa! That tickles!', 'I\'m a mercenary vice captain too, so I\'ll do my best!', 'I\'ll join forces with Tivey to lead from the front!'],
    tapMotions: ['act_bikkuri', 'act_egao', 'act_unazuku'],
  },
  {
    id: 'hetaro_musha01', name: 'Hetaro', outfit: 'Samurai Armor', initial: 'H', color: 0xeab308,
    quote: 'Samurai armor really focuses the mind.',
    greetLines: ['Donning samurai armor really sharpens my focus.', 'To protect my sister, forward!'],
    tapLines: ['Leave the command to me!', 'I\'m happy you think the armor suits me.', 'Let\'s all make it back safely!'],
    tapMotions: ['act_egao', 'act_unazuku', 'act_hohoemu'],
  },
  {
    id: 'tibby01', name: 'Tivey', outfit: 'Mercenary', initial: 'T', color: 0x84cc16,
    quote: 'I\'m Tivey. Leave the ledgers to me.',
    greetLines: ['I\'m Tivey. Leave calculating the ledgers to me.', 'Keeping Big Sister Mimi and the others in check is my job.'],
    tapLines: ['Please don\'t poke me, it messes up my calculations...', 'Phew, calculating expenses is hard work, you know.', 'But if it\'s for my family, I can push through.'],
    tapMotions: ['act_bikkuri', 'act_unazuku', 'act_nayamu'],
  },

  // --- Shion ---
  {
    id: 'shion01', name: 'Shion', outfit: 'Phantasmist', initial: 'S', color: 0x22c55e,
    quote: 'I\'m Shion, your guide to Remembrance Village!',
    greetLines: ['Shion here! Let me show you around Lost in Memories!', 'Welcome back! Welcome to Remembrance Village!', 'Let\'s go get your memories back!'],
    tapLines: ['Whoa! Warn me before you poke me!', 'Hehe. Counting on me, are you?', 'Keep an eye out for changes to your memories!', 'I\'ll be with you every step of the way!'],
    tapMotions: ['act_egao', 'act_bikkuri', 'act_punpun', 'act_hohoemu'],
  },
  {
    id: 'shion_previous01', name: 'Shion', outfit: 'The Past', initial: 'S', color: 0x22c55e,
    quote: 'This is how I used to look...',
    greetLines: ['This is how I used to look... It\'s a bit embarrassing.', 'These are memories from before Remembrance Village was created.'],
    tapLines: ['How do I look to you back then?', 'I just wanted to protect the people precious to me.', 'I\'m so glad I got to meet the you of today.'],
    tapMotions: ['act_hohoemu', 'act_egao', 'act_kanashimu'],
  },
  { id: 'shion_spa01', card: 14103001, name: 'Shion', outfit: 'Autumn Leaf Hot Springs', initial: 'S', color: 0x22c55e, tapMotions: ['act_egao', 'act_unazuku'] },
  { id: 'shion_bunny01', card: 14104001, name: 'Shion', outfit: 'Bouncing Bunny Waitress', initial: 'S', color: 0x22c55e, tapMotions: ['act_egao', 'act_unazuku'] },

  // --- Elsa ---
  {
    id: 'elsa01', name: 'Elsa', outfit: 'Cloak', initial: 'E', color: 0x881337,
    quote: 'I am Elsa, the assassin beneath the moon.',
    greetLines: ['My... My name is Elsa. Elsa Granhiert.', 'How nice... I wonder if I can feel your warmth?', 'I wonder if I\'ll get to admire some wonderful bowels today...'],
    tapLines: ['Fufu... Do you really want me to carve open my entrails for you that badly?', 'Touching me so suddenly... What a naughty person...', 'Won\'t you show me those beautiful entrails of yours?', 'That tickles... It makes my kukri blades ache with desire.'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku'],
  },
  {
    id: 'elsa_nomantle01', name: 'Elsa', outfit: 'Without Cloak', initial: 'E', color: 0x881337,
    quote: 'Dressing light makes it easier to move.',
    greetLines: ['Light attire makes it easier to approach my prey.', 'Fufu, are you entranced by my bare skin?'],
    tapLines: ['Do I look defenseless? Would you like to try your luck?', 'I\'d love to feel your warm blood.', 'Fufu, how exciting...'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_unazuku'],
  },
  {
    id: 'elsa_after20y01', name: 'Elsa', outfit: '20 Years Later', initial: 'E', color: 0x881337,
    quote: 'Even as time passes, my thirst never fades.',
    greetLines: ['Twenty years mean nothing to me.', 'Today as well, someone\'s warmth calls out to me.'],
    tapLines: ['Would you like a taste of my mature blade?', 'Fufu... don\'t think you can run away.', 'My love for beautiful entrails never changes.'],
    tapMotions: ['act_hohoemu', 'act_egao', 'act_unazuku'],
  },
  {
    id: 'elsa_wedding01', name: 'Elsa', outfit: 'Bride', initial: 'E', color: 0x881337,
    quote: 'A pure white bridal outfit... Isn\'t it wonderful?',
    greetLines: ['A pure white dress... I wonder if it would look lovely stained in blood.', 'Will you offer your life to me as your bride?'],
    tapLines: ['An eternal vow... together with your entrails.', 'Fufu, accept this knife of eternal vows.', 'Let us begin a beautiful night...'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri'],
  },
  { id: 'elsa_magician01', card: 10804001, name: 'Elsa', outfit: 'Glamorous Conjuring', initial: 'E', color: 0x881337, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },
  { id: 'elsa_xmas01', card: 10805001, name: 'Elsa', outfit: 'Crimson Gift', initial: 'E', color: 0x881337, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },

  // --- Petelgeuse ---
  {
    id: 'petelgeuse01', name: 'Petelgeuse', outfit: 'Sin Archbishop', initial: 'P', color: 0x15803d,
    quote: 'Petelgeuse Romanee-Conti... representing Sloth... I am!',
    greetLines: ['Witch\'s Cult Sin Archbishop representing Sloth, Petelgeuse Romanee-Conti... I am!', 'You are diligent, aren\'t you?! Truly, truly wonderful!', 'My brain... TREMBLES!'],
    tapLines: ['You! Are you... responding to love, TO LOVE?!', 'How slothful! Sloth, sloth, sloth, SLOTHFUL!', 'Ah... the Unseen Hand reaches for you...!', 'Your diligence is worthy of the Witch\'s favor!'],
    tapMotions: ['act_ikaru', 'act_bikkuri', 'act_sakebu', 'act_unazuku'],
  },

  // --- Echidna ---
  {
    id: 'echidna01', name: 'Echidna', outfit: 'Witch of Greed', initial: 'E', color: 0xffffff,
    quote: 'My name is Echidna. The Witch of Greed.',
    greetLines: ['My name is Echidna. Perhaps referring to myself as the \'Witch of Greed\' would be more familiar?', 'Hello, welcome to my tea party.', 'I love knowledge. I\'d like to learn more about you as well.'],
    tapLines: ['Fufu, touching me shows a healthy level of intellectual curiosity.', 'Would you care to drink some tea brewed from my bodily fluids?', 'Your very existence greatly stimulates my desire for knowledge.', 'How embarrassing... I\'m really not very good at social interactions.'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_kangaeru'],
  },
  {
    id: 'echidna_xmas01', name: 'Echidna', outfit: 'Christmas', initial: 'E', color: 0xffffff,
    quote: 'A tea party on this holy night isn\'t bad either.',
    greetLines: ['Welcome to the holy night tea party. Allow me to share some special knowledge with you.', 'A gift for me? That certainly piques my intellectual curiosity.'],
    tapLines: ['Having a conversation while taking in the snowy landscape has a certain elegance to it.', 'Fufu, a holy night spent with me will be anything but boring.', 'Tell me more about so many things.'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_doya'],
  },
  {
    id: 'echidna_valentine01', name: 'Echidna', outfit: 'Valentine\'s', initial: 'E', color: 0xffffff,
    quote: 'A gift infused with my knowledge.',
    greetLines: ['I\'ve given form to my own interpretation of the ritual known as Valentine\'s.', 'It\'s a special gift for you. Will you accept it?'],
    tapLines: ['Care to analyze its components? I believe affection is included as well.', 'Fufu, observing your reactions is truly fascinating.', 'Shall we enjoy this sweet moment together?'],
    tapMotions: ['act_egao', 'act_hohoemu', 'act_doya'],
  },
  { id: 'echidna_summer01', card: 18404001, name: 'Echidna', outfit: 'Dazzling Summer Moment', initial: 'E', color: 0xffffff, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },
  { id: 'echidna_magical01', card: 18406001, name: 'Echidna', outfit: 'Magical Girl White Gloxinia', initial: 'E', color: 0xffffff, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },

  // --- Garfiel & Frederica ---
  {
    id: 'garfiel01', name: 'Garfiel', outfit: 'Shield of the Sanctuary', initial: 'G', color: 0xd97706,
    quote: 'I\'m the Shield of the Sanctuary, the great Garfiel!',
    greetLines: ['I\'m the Shield of the Sanctuary, the great Garfiel Tinsel!', 'Now that the strongest guy around is here, you\'ve got the strength of a hundred men!'],
    tapLines: ['Stop poking me! I\'ll crunch ya with my fangs!', 'Heh, my training\'s on a whole \'nother level!', 'I\'ll do anything for Big Sis Ram!'],
    tapMotions: ['act_doya', 'act_ikaru', 'act_egao', 'act_sakebu'],
  },
  { id: 'garfiel_tigeryear01', card: 15702001, name: 'Garfiel', outfit: 'Butler & Bodyguard', initial: 'G', color: 0xd97706, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },
  {
    id: 'frederica01', name: 'Frederica', outfit: 'Maid', initial: 'F', color: 0xd97706,
    quote: 'I am Frederica, the head maid of Roswaal Manor.',
    greetLines: ['I am Frederica Baumann, head maid of Roswaal Manor.', 'I have been waiting for your return.'],
    tapLines: ['I know the proper etiquette to hide my fangs.', 'Fufu, leave the discipline of the manor to me.', 'Has my younger brother Garfiel been causing trouble for you?'],
    tapMotions: ['act_hohoemu', 'act_egao', 'act_unazuku'],
  },
  { id: 'frederica_tigeryear01', card: 15102001, name: 'Frederica', outfit: 'Japanese-Style Head Maid', initial: 'F', color: 0xd97706, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },

  // --- Witches ---
  {
    id: 'typhon01', name: 'Typhon', outfit: 'Witch of Pride', initial: 'T', color: 0x06b6d4,
    quote: 'Hurry up and confess your sins!',
    greetLines: ['I\'m Typhon! The Witch of Pride!', 'Are you a bad person? A good person? Hurry up and confess!'],
    tapLines: ['Give me a tight handshake! If it doesn\'t hurt, you\'re not a bad person!', 'Hmph! If you play pranks on me, I\'ll judge you!', 'Are you gonna rub my tummy? Ehehe~!'],
    tapMotions: ['act_egao', 'act_bikkuri', 'act_doya'],
  },
  {
    id: 'minerva01', name: 'Minerva', outfit: 'Witch of Wrath', initial: 'M', color: 0xf43f5e,
    quote: 'I can\'t just stand by and watch anyone get hurt!',
    greetLines: ['I\'m Minerva! The Witch of Wrath!', 'There\'s no way I can just ignore someone crying!'],
    tapLines: ['Heal by punching! That\'s my way of doing things!', 'Are you hurt anywhere!? Are you okay!?', 'I\'ll blow away all unreasonable sadness with my fists!'],
    tapMotions: ['act_ikaru', 'act_egao', 'act_bikkuri'],
  },
  { id: 'minerva_xmas01', card: 19302001, name: 'Minerva', outfit: 'Gift Wishing for Smiles', initial: 'M', color: 0xf43f5e, tapMotions: ['act_bikkuri', 'act_unazuku'] },
  {
    id: 'daphne01', name: 'Daphne', outfit: 'Witch of Gluttony', initial: 'D', color: 0x78716c,
    quote: 'I\'m so hungry...',
    greetLines: ['I am Daphne... The Witch of Gluttony...', 'I\'m so hungry, I feel like I\'m going to die...'],
    tapLines: ['May I eat you...? *Chomp!*', 'I\'m just sitting quietly inside my centipede coffin...', 'I want to eat lots of delicious things...'],
    tapMotions: ['act_nayamu', 'act_bikkuri', 'act_hohoemu'],
  },
  {
    id: 'carmilla01', name: 'Carmilla', outfit: 'Witch of Lust', initial: 'C', color: 0xf472b6,
    quote: 'U-Um... Please don\'t look at me...',
    greetLines: ['U-Um... I\'m Carmilla... The Witch of Lust...', 'I-I\'m not good at being around people...'],
    tapLines: ['Hya! P-Please don\'t touch me~!', 'I-If you stare at me, you won\'t be able to breathe, you know...?', 'I just want to be loved...'],
    tapMotions: ['act_bikkuri', 'act_kanashimu', 'act_hohoemu'],
  },
  {
    id: 'sekhmet01', name: 'Sekhmet', outfit: 'Witch of Sloth', initial: 'S', color: 0x64748b,
    quote: 'Sigh... Even breathing is too much of a hassle...',
    greetLines: ['Haa... I\'m Sekhmet... The Witch of Sloth...', 'Even standing up is a pain... Sigh...'],
    tapLines: ['Even the effort to poke me is a waste...', 'Just let me lie down... Haa...', 'I\'ll put off everything troublesome for later...'],
    tapMotions: ['act_tameiki', 'act_nayamu', 'act_unazuku'],
  },

  // --- Story characters ---
  {
    id: 'rom01', name: 'Old Man Rom', outfit: 'Giant', initial: 'O', color: 0x71717a,
    quote: 'I\'m Old Man Rom of the loot house. Come to sell something?',
    greetLines: ['I\'m Old Man Rom of the loot house. Come to sell something?', 'Thanks for always taking care of Felt.'],
    tapLines: ['Don\'t underestimate the brute strength of a Giant.', 'Wanna grab a drink before you go?', 'If you make Felt cry, you won\'t get off easy.'],
    tapMotions: ['act_unazuku', 'act_egao', 'act_tameiki'],
  },
  {
    id: 'kadomon01', name: 'Kadomon', outfit: 'Appa Vendor', initial: 'K', color: 0xef4444,
    quote: 'If you\'re not buying Appas, beat it!',
    greetLines: ['Welcome! Fresh Appas right here!', 'No window shoppers allowed!'],
    tapLines: ['If you\'re not buying Appas, beat it!', 'Eat a tasty Appa and perk yourself up!', 'Good business today for the sake of the family!'],
    tapMotions: ['act_ikaru', 'act_egao', 'act_unazuku'],
  },
  {
    id: 'ton01', name: 'Gaston', outfit: 'Ton', initial: 'G', color: 0x3b82f6,
    quote: 'I\'m the great Ton of our trio!',
    greetLines: ['I\'m the great Ton of our trio!', 'Gentle-hearted and strong as an ox, that\'s me!'],
    tapLines: ['Me, Kan, and Chin run the Royal Capital!', 'Hand over your pocket change if you don\'t wanna get hurt!', '...Though to be honest, I don\'t really wanna be rough.'],
    tapMotions: ['act_doya', 'act_bikkuri', 'act_nayamu'],
  },
  {
    id: 'kan01', name: 'Camberley', outfit: 'Kan', initial: 'C', color: 0x10b981,
    quote: 'Don\'t look down on the great Kan!',
    greetLines: ['Don\'t look down on me just \'cause I\'m small! I\'m the great Kan!', 'We\'re recruiting henchmen! Wanna join?'],
    tapLines: ['I\'m way faster than Ton!', 'Heh, I won\'t lose to anyone when it comes to guts!', 'When the three of us are together, we fear nothing!'],
    tapMotions: ['act_ikaru', 'act_doya', 'act_egao'],
  },
  {
    id: 'chin01', name: 'Rachins', outfit: 'Chin', initial: 'R', color: 0x8b5cf6,
    quote: 'Heh, found ourselves an easy target!',
    greetLines: ['The deadly-bladed Lord Chin has arrived!', 'Heh, found us some good prey!'],
    tapLines: ['Wanna see what I can do with a knife?', 'I\'ll follow big brothers Ton and Kan anywhere!', 'Ambushes in back alleys are my specialty!'],
    tapMotions: ['act_doya', 'act_ikaru', 'act_bikkuri'],
  },
  {
    id: 'bordeaux01', name: 'Bordeaux', outfit: 'Civil Official', initial: 'B', color: 0x6b7280,
    quote: 'I am Bordeaux Zergef of the Council of Wise Men.',
    greetLines: ['I am Bordeaux Zergef of the Lugunica Council of Wise Men.', 'It is our duty to strictly oversee the course of the Royal Selection.'],
    tapLines: ['Impudent fool! Know your place!', 'I will never allow anyone to disrupt the nation\'s order!', 'In accordance with the Dragon\'s Covenant, we must welcome the rightful king.'],
    tapMotions: ['act_ikaru', 'act_unazuku', 'act_tameiki'],
  },
  {
    id: 'tarco01', name: 'Tarco', outfit: 'Dog Demon', initial: 'T', color: 0xd97706,
    quote: 'Dog Demon Struggling Against the Past',
    greetLines: ['I am Tarco, a dog demon struggling against the past.', 'I have no intention of bending my beliefs.'],
    tapLines: ['My fangs aren\'t broken yet.', 'I fight only for what I must protect.', 'Hmph, I have no need for pity.'],
    tapMotions: ['act_ikaru', 'act_unazuku', 'act_shinken'],
  },
  {
    id: 'zelga01', name: 'Zelga', outfit: 'Merchant', initial: 'Z', color: 0x059669,
    quote: 'I am the merchant Zerga. Pleased to meet you.',
    greetLines: ['I am the merchant Zerga. I look forward to doing good business with you.', 'I picked up some fine goods during my travels.'],
    tapLines: ['Honest trade is my motto.', 'Travel holds many dangers, but the rewards are great.', 'I am grateful for our acquaintance.'],
    tapMotions: ['act_hohoemu', 'act_egao', 'act_unazuku'],
  },
  // --- looks from the cards (the gallery cards whose model had no entry; card: the card id) ---
  { id: 'green01', card: 12601001, name: 'Plum', outfit: 'Heartfelt Thanks', initial: 'P', color: 0x7c6ff0, tapMotions: ['act_egao', 'act_bikkuri', 'act_unazuku'] },
  { id: 'alcor01', card: 13901001, name: 'Alcor', outfit: 'One Who Abandoned the Past', initial: 'A', color: 0x7c6ff0, tapMotions: ['act_hohoemu', 'act_unazuku'] },
  { id: 'lilac01', card: 14201001, name: 'Lyra', outfit: 'Bewitching Phantasmist', initial: 'L', color: 0x7c6ff0, tapMotions: ['act_hohoemu', 'act_unazuku', 'act_odoroku'] },
  { id: 'lilac_spa01', card: 14202001, name: 'Lyra', outfit: 'Moonlight Hot Springs', initial: 'L', color: 0x7c6ff0, tapMotions: ['act_hohoemu', 'act_unazuku', 'act_odoroku'] },
  { id: 'lilac_bunny01', card: 14203001, name: 'Lyra', outfit: 'Chic Twilight Bunny', initial: 'L', color: 0x7c6ff0, tapMotions: ['act_hohoemu', 'act_unazuku', 'act_odoroku'] },
  { id: 'mary_robe01', card: 15602001, name: 'Meili', outfit: 'Little Mabeast Tamer', initial: 'M', color: 0x7c6ff0, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },
  { id: 'mary_magician01', card: 15603001, name: 'Meili', outfit: 'Mabeast Summoning Conjuration', initial: 'M', color: 0x7c6ff0, tapMotions: ['act_egao', 'act_hohoemu', 'act_bikkuri', 'act_unazuku', 'act_odoroku'] },
  { id: 'regulus01', card: 19001001, name: 'Regulus', outfit: 'Greed Claiming Selflessness', initial: 'R', color: 0x7c6ff0, tapMotions: ['act_egao', 'act_hohoemu', 'act_unazuku', 'act_odoroku'] },
  { id: 'tesera01', card: 20501001, name: 'Tesera', outfit: 'Spirit Opening Possibilities', initial: 'T', color: 0x7c6ff0, tapMotions: ['act_hohoemu', 'act_unazuku', 'act_odoroku'] },
  // --- Pairs: the cards drawn with two models (Home2.Voice.IsPairChara: live2d_filename holds both, '<BR>' between), the
  // first at live2d_root2_left, the second at live2d_root2_right; their lines are said in turn (PairVoiceControl) ---
  { id: 'ramrem_idol01', pair: ['ram_idol01', 'rem_idol01'], card: 22902001, name: 'Ram & Rem', outfit: 'Idol Sisters', initial: 'R', color: 0xd27ab0 },
  { id: 'subarubeatrice01', pair: ['subaru_butler02', 'beatrice02'], card: 24902001, name: 'Subaru & Beatrice', outfit: 'Bright Idea for Fireworks Viewing', initial: 'S', color: 0xc8a050 },
  { id: 'emiliarem_girl_festival01', pair: ['emilia_girl_festival01', 'rem_girl_festival01'], card: 25102001, name: 'Emilia & Rem', outfit: 'A Pair of Ohina Dolls', initial: 'E', color: 0xe08aa0 },
];

// Compute display title for each character
for (const c of CHARACTERS) {
  c.title = c.outfit && c.outfit !== 'Default' ? `${c.name} (${c.outfit})` : c.name;
  c.greetLines ??= [`Welcome back! It's ${c.name}.`];
  c.tapLines ??= ['What is it?', 'Hehe, that tickles.', 'Did you call for me?'];
  c.tapMotions ??= DEFAULT_MOTIONS;
}

const CHAR_BY_ID = new Map(CHARACTERS.map(c => [c.id, c]));

export function getCharacter(id) {
  return CHAR_BY_ID.get(id) || CHARACTERS[0];
}
