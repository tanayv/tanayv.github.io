
/* <========================== Load Images ==============================> */
import charoThumbnail from "./../images/covers/charo.jpg";
import turkboxThumbnail from "./../images/covers/turkbox.png";
import clickbaitThumbnail from "./../images/covers/clickbait.png";


const longforms = [
    {
        "name": "Turkbox", 
        "description": "A platform that allows reader to pay for online news by helping train artificial intelligence",
        "thumbnail": turkboxThumbnail,
        "link": "/blog/turkbox",
    },
    {
        "name": "Charo", 
        "description": "Automating the process of looking up and translating lyrics of French rap songs using React and Redux",
        "thumbnail": charoThumbnail,
        "link": "/blog/charo"
    },
    {
        "name": "Clickbait Repel", 
        "description": "How can we make the web more hostile towards poorly researched news?",
        "thumbnail": clickbaitThumbnail,
        "link": "/blog/clickbait"
    }
];

export {
    longforms
}