export interface ArticleBlock {
    tag: "p" | "h2"
    text: string
}

export interface ArticleItem {
    id: string
    title: string
    slug: string
    excerpt: string
    category: "Product" | "Guides" | "Security" | "Company"
    date: string
    dateLabel: string
    readTime: string
    author: string
    body: ArticleBlock[]
}

// Exported verbatim from Framer CMS collection "Articles" (hB_RG7JfH).
// Note: residual "Credo" references inside the original CMS rich-text bodies were updated to "Vcartone" for brand consistency.
export const ARTICLES: ArticleItem[] = [
    {
        id: "VZE2ECqUD",
        title: "Introducing zero foreign fees on every transfer",
        slug: "introducing-zero-foreign-fees-on-every-transfer",
        excerpt:
            "From today, every Vcartone account sends money abroad at the real exchange rate with no markup and no hidden fee.",
        category: "Product",
        date: "2026-11-18T00:00:00.000Z",
        dateLabel: "Nov 18, 2026",
        readTime: "4 min read",
        author: "Ama Boateng",
        body: [
            {
                tag: "p",
                text: "Sending money across borders has always come with a catch. The rate you see is rarely the rate you get, and the fee is usually buried in the small print. Today we’re removing that catch for good.",
            },
            { tag: "h2", text: "What’s changing" },
            {
                tag: "p",
                text: "Every transfer on Vcartone now uses the real mid-market rate. We don’t add a margin on top, and we show the exact amount your recipient will get before you tap send.",
            },
            {
                tag: "p",
                text: "Personal accounts get zero foreign fees on up to $1,000 a month. Plus and Business accounts get it on every transfer, with no cap.",
            },
            { tag: "h2", text: "Why we did it" },
            {
                tag: "p",
                text: "We started Vcartone because our own families were losing money every time they sent it home. Fair pricing isn’t a feature for us. It’s the reason the company exists.",
            },
        ],
    },
    {
        id: "NEwGmrNpL",
        title: "How to send money abroad in under a second",
        slug: "how-to-send-money-abroad-in-under-a-second",
        excerpt:
            "A step-by-step guide to your first international transfer, from adding a recipient to tracking delivery.",
        category: "Guides",
        date: "2026-11-04T00:00:00.000Z",
        dateLabel: "Nov 4, 2026",
        readTime: "5 min read",
        author: "Jason Reed",
        body: [
            {
                tag: "p",
                text: "Your first international transfer takes about a minute to set up. After that, sending again to the same person takes a couple of taps.",
            },
            { tag: "h2", text: "1. Add your recipient" },
            {
                tag: "p",
                text: "Tap Send, then New recipient. Add their name and either their Vcartone username, phone number or bank details. We check the details as you type so mistakes get caught early.",
            },
            { tag: "h2", text: "2. Choose the amount" },
            {
                tag: "p",
                text: "Enter what you want to send or what you want them to receive. You’ll see the exact rate, the fee (usually zero) and the delivery time before you confirm.",
            },
            { tag: "h2", text: "3. Confirm and track" },
            {
                tag: "p",
                text: "Confirm with Face ID or your passcode. Most transfers land in under a second, and you’ll both get a notification the moment it arrives.",
            },
        ],
    },
    {
        id: "KYlUAyZGw",
        title: "Five habits that keep your account safe",
        slug: "five-habits-that-keep-your-account-safe",
        excerpt:
            "Simple steps that make your Vcartone account much harder to break into, and how to spot the scams that try anyway.",
        category: "Security",
        date: "2026-10-21T00:00:00.000Z",
        dateLabel: "Oct 21, 2026",
        readTime: "6 min read",
        author: "Sofia Alvarez",
        body: [
            {
                tag: "p",
                text: "Vcartone runs fraud checks on every payment, but a few habits on your side make your account dramatically safer.",
            },
            { tag: "h2", text: "Turn on biometric login" },
            {
                tag: "p",
                text: "Face ID or fingerprint unlock means a stolen passcode alone can’t open your account. You’ll find it under Settings, then Security.",
            },
            { tag: "h2", text: "Never share one-time codes" },
            {
                tag: "p",
                text: "Vcartone will never call, text or email to ask for a code. If someone asks for one, it’s a scam. Hang up and contact us in the app.",
            },
            { tag: "h2", text: "Freeze cards you aren’t using" },
            {
                tag: "p",
                text: "Freezing a card takes one tap and can be undone just as fast. It’s the easiest way to stop surprise charges on a card you’ve lost or stopped using.",
            },
        ],
    },
    {
        id: "CWsYx3mpK",
        title: "Virtual cards: one for every subscription",
        slug: "virtual-cards-one-for-every-subscription",
        excerpt:
            "Create a separate virtual card for each subscription and stay in control of every recurring payment.",
        category: "Product",
        date: "2026-10-07T00:00:00.000Z",
        dateLabel: "Oct 7, 2026",
        readTime: "3 min read",
        author: "Lina Okafor",
        body: [
            {
                tag: "p",
                text: "Subscriptions have a way of piling up. Virtual cards give each one its own card number, so you can see exactly what’s being charged and stop it anytime.",
            },
            { tag: "h2", text: "Create a card in seconds" },
            {
                tag: "p",
                text: "Open Cards, tap New virtual card and give it a name like Streaming or Gym. It’s ready to use immediately.",
            },
            { tag: "h2", text: "Set limits and freeze" },
            {
                tag: "p",
                text: "Add a monthly limit so a price rise can’t slip past you, or freeze the card to cancel a subscription without the back-and-forth.",
            },
        ],
    },
    {
        id: "XbhP9vIQD",
        title: "Vcartone reaches 2 million people",
        slug: "vcartone-reaches-2-million-people",
        excerpt:
            "Five years after starting in Accra, Vcartone now helps more than two million people move money across 150 countries.",
        category: "Company",
        date: "2026-09-15T00:00:00.000Z",
        dateLabel: "Sep 15, 2026",
        readTime: "4 min read",
        author: "Kofi Mensah",
        body: [
            {
                tag: "p",
                text: "When we launched in 2021 we had a small office in Accra, a handful of beta users and a big belief: moving money should be as easy as sending a message.",
            },
            { tag: "h2", text: "What two million looks like" },
            {
                tag: "p",
                text: "Students paying rent across borders. Freelancers getting paid by clients on three continents. Families sending support home every month. Every one of them chose Vcartone, and we don’t take that lightly.",
            },
            { tag: "h2", text: "What’s next" },
            {
                tag: "p",
                text: "We’re expanding business accounts, adding more local payment methods and investing even more in security. Thank you for growing with us.",
            },
        ],
    },
    {
        id: "kTCAAsP9P",
        title: "A freelancer's guide to getting paid internationally",
        slug: "a-freelancer-s-guide-to-getting-paid-internationally",
        excerpt:
            "How to invoice overseas clients, avoid conversion losses and get paid faster with a multi-currency wallet.",
        category: "Guides",
        date: "2026-08-28T00:00:00.000Z",
        dateLabel: "Aug 28, 2026",
        readTime: "7 min read",
        author: "Tomi Adeyemi",
        body: [
            {
                tag: "p",
                text: "Working with clients abroad is one of the best ways to grow as a freelancer. Getting paid by them shouldn’t eat into what you earn.",
            },
            { tag: "h2", text: "Hold the currency you’re paid in" },
            {
                tag: "p",
                text: "With a multi-currency wallet you can receive dollars, euros or pounds and keep them until you need them, instead of converting at a bad moment.",
            },
            { tag: "h2", text: "Share local account details" },
            {
                tag: "p",
                text: "Clients pay faster when it feels like a local transfer. Vcartone gives you account details in major currencies so they can pay you like any other supplier.",
            },
            { tag: "h2", text: "Convert when it suits you" },
            {
                tag: "p",
                text: "When you’re ready, convert at the real exchange rate with no markup and move the money to your local account in seconds.",
            },
        ],
    },
]
