'use client';

import { useState } from 'react';

const faqs = [
  {
    q: 'Do I need any experience with drawing or sacred geometry?',
    a: "None at all. This course is built for complete beginners, including people who've never held a compass. Module 1 starts with the fundamentals of mandala art and walks you through your very first drawing step by step.",
  },
  {
    q: 'How much does everything cost to get started?',
    a: "Under $30 total. A beginner set of black fineliners and a black marker ($10 to $15), a school geometry set with a compass, protractor and ruler ($6 to $10), a pencil and eraser, and a pad of drawing paper ($5 to $10). You'll find an Amazon link for each one at mandalapractice.com/materials. You do NOT need expensive specialty supplies.",
  },
  {
    q: 'Will you tell me which materials to buy and where to get them?',
    a: "Yes. Module 2 shows you every tool, one by one: paper, pencil, eraser, ruler, compass, protractor, fineliners and a marker. Our materials page (mandalapractice.com/materials) has an Amazon link for each one.",
  },
  {
    q: 'What materials do I need for my first mandala?',
    a: "Everything you need costs under $30. A basic starter kit: a set of black fineliner pens, a black marker, a compass, a protractor, a ruler, a pencil, an eraser and a pad of smooth drawing paper (100 to 150 GSM). Module 2 shows you each one. For the colored mandala lesson you'll also want a few colored brush pens (optional).",
  },
  {
    q: 'Can I do this in a small apartment?',
    a: "Absolutely. All you need is a desk or kitchen table and a flat surface. No studio, no workshop, no special equipment. Most of our students draw at their kitchen table. You can even do it on a lap desk.",
  },
  {
    q: 'Will this work with materials available in my country?',
    a: "Yes. The materials used in this course are available worldwide through online retailers. Fineliner sets, compasses, and drawing paper ship internationally, and most other supplies are available anywhere. Any brand works, and once you're comfortable you only need a pen and paper.",
  },
  {
    q: 'How much time does a mandala take?',
    a: "Your first mandala takes about 1 to 2 hours from setup to finished. Setting up the grid takes 10 to 15 minutes, drawing the rings and motifs takes 45 to 90 minutes, and shading plus signing takes another 5 to 10 minutes. It's one of the most rewarding creative hobbies for the time invested.",
  },
  {
    q: 'How long until my work looks like the stunning pieces I see online?',
    a: "Your very first mandala will have that signature sacred geometry look. That happens in under two hours. The beauty comes from the symmetry, not years of practice. The initial \"wow\" moment is immediate. Every mandala after that just gets more refined.",
  },
  {
    q: "I'm not artistic at all. Can I still do this?",
    a: "Mandala art is fundamentally different from realistic drawing. The images are created by a handful of repeating motifs on a symmetry grid, not by detailed sketching. If you can sign your name, you can create stunning mandalas. The geometry does the artistry for you.",
  },
  {
    q: 'What if my first mandala doesn\'t turn out well?',
    a: "The Troubleshooting Guide covers every common mistake so you can fix almost any issue on your next mandala. But honestly, even imperfect mandalas look beautiful. That's the magic of this art form. The symmetry hides most mistakes, and each piece is unique. With paper costing a few cents a sheet, a learning experience is never a disaster.",
  },
  {
    q: "What's the refund policy?",
    a: "90-day money-back guarantee. Try the entire course. Get your materials. Draw your first mandala. If you don't love it, email us within 90 days and we'll refund you in full. No questions asked. No hoops.",
  },
  {
    q: 'How is the content delivered?',
    a: "Instant access to our private course platform. All video lessons and downloadable PDFs organized by module. Watch on any device: phone, tablet, or computer. Lifetime access, so go at your own pace. There's no schedule and no expiration.",
  },
  {
    q: 'Is it safe to purchase online?',
    a: "Yes. Payments are processed through Stripe, the same secure payment platform used by millions of businesses worldwide (including Amazon, Google, and Shopify). We never see your card details.",
  },
  {
    q: 'Are the inks and pens safe to use?',
    a: "Yes. The fineliner pens used in this course are non-toxic and meet international safety standards. They can temporarily mark your fingers if you grip the tip, but it washes off easily with soap and water. There are no harsh chemicals involved. Perfectly safe for use at home, including at a kitchen table.",
  },
  {
    q: 'Have a specific question?',
    a: "Email us at hello@mandalapractice.com and we'll get back to you as soon as possible.",
  },
];

export default function FaqAccordion({ items = faqs }: { items?: { q: string; a: string }[] } = {}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div className="faq-list">
      {items.map((faq, i) => (
        <div key={i} className="faq-item">
          <button
            className="faq-q"
            onClick={() => setOpenIndex(openIndex === i ? null : i)}
            type="button"
          >
            <span className="faq-q-text">{faq.q}</span>
            <span className={`faq-icon ${openIndex === i ? 'open' : ''}`}>+</span>
          </button>
          <div className={`faq-answer ${openIndex === i ? 'open' : ''}`}>
            <div className="faq-answer-inner">
              <p className="faq-a">{faq.a}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
