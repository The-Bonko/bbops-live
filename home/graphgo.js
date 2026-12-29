// ?graph: the home as a graph of its own nodes (home/graph/), beside this one.
if (/[?&]graph(&|=|$)/.test(location.search)) location.replace('graph/' + location.hash);
