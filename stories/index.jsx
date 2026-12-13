import { useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import FlipCard from './FlipCard';

const stories = [
  [
    "A Minor Road Accident",
    "At 19, I had a minor accident while riding around Erhai Lake during a trip to Yunnan.",
    "I love this scar because it holds a piece of my youth."
  ],
  [
    "A Birthmark",
    "My birthmark looks like a little goldfish on dry, cracked earth.",
    "I’m grateful to her for watching over me."
  ],
  [
    "An Eyebrow Piercing Scar",
    "I love the marks on my body.",
    "They’re like little stories I’ve kept along the way.",
    "I think they’re really cool."
  ],
  [
    "A Knife Scar",
    "My first love accidentally cut me with a knife.",
    "I still miss him deeply."
  ],
  [
    "Self-Harm Scars",
    "I actually have a really lovely idea: getting a tattoo of a little kitten playing with a ball of yarn, with a long strand winding around my arm.",
    "My scars would become part of the yarn."
  ],
  [
    "A Bicycle Accident",
    "My foot got caught in the spokes while riding on my grandfather’s bicycle.",
    "He was the person who treated me with the most kindness in the world, but he died by suicide.",
    "I miss him dearly."
  ],
  [
    "A Scar from a Fall",
    "Come on, how many people have a full moon on their right leg?",
    "I’ve always loved the moon.",
    "“At least we still have the moon.”"
  ],
  [
    "A Surgical Scar",
    "This pink scar looks like a necklace I can never take off."
  ]
];

function PhotoStory({ src, alt, number }) {
  const [title, ...paragraphs] = stories[number - 1];
  const [flipped, setFlipped] = useState(false);
  const photoButton = useRef(null);
  const backButton = useRef(null);
  const transferFocus = useRef(null);

  function changeFace(next) {
    const currentFace = flipped ? backButton : photoButton;
    if (document.activeElement === currentFace.current) {
      transferFocus.current = next ? backButton : photoButton;
    }
    setFlipped(next);
  }

  useLayoutEffect(() => {
    transferFocus.current?.current?.focus({ preventScroll: true });
    transferFocus.current = null;
  }, [flipped]);

  return (
    <FlipCard
      axis="y"
      flipped={flipped}
      onFlipChange={changeFace}
      flipOnClick
      draggable={false}
      tilt={false}
      glare={false}
      hoverScale={1}
      perspective={1100}
      radius={0}
      shadow={false}
      background="transparent"
      front={
        <button ref={photoButton} type="button" className="story-open" aria-label={`Read story for ${alt.toLowerCase()}`}>
          <img className="story-photo" src={src} alt={alt} draggable={false} />
        </button>
      }
      back={
        <button ref={backButton} type="button" className="story-interview" title="Flip back to the photograph">
          <span className="story-copy"><strong>· {title}</strong>{paragraphs.map(text => <span key={text}>{text}</span>)}</span>
        </button>
      }
    />
  );
}

const photoPage = document.querySelector('.stories-page');
let mountedPhotos = [];
let photoSession = 0;

function mountPhotos() {
  mountedPhotos = Array.from(photoPage.querySelectorAll('.story-photo-mount'), mount => {
    const photo = mount.querySelector('img');
    const root = createRoot(mount);
    const props = {src: photo.getAttribute('src'), alt: photo.alt, number: mount.dataset.story};
    return key => root.render(<PhotoStory key={key} {...props} />);
  });
  for (const render of mountedPhotos) render(photoSession);
}

mountPhotos();

photoPage.addEventListener('site:leave', () => {
  photoSession++;
  for (const render of mountedPhotos) render(photoSession);
});