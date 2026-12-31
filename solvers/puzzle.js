/* A puzzle page: the game itself runs in the frame (noodle-pop/play/, level from the address). */
document.querySelector('.game iframe').addEventListener('load', e => e.target.classList.add('on'));
window.npNext = () => { location.href = document.getElementById('puzNext').href; };   // the game's Next key
document.getElementById('answer').addEventListener('toggle', e => { if (e.target.open) { e.target.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); window.npTrack && window.npTrack('puzzle_solution_reveal', { slug: location.pathname.split('/').pop().replace('.html', '') }); } });
