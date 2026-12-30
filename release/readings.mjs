// Original pilot passages. Preserve v1 ids for historical review only.
const texts = [
`When a piano arrived at West Station, I expected noise. I sold newspapers there, and the announcements were hard enough to hear. For the first week, hardly anyone touched the instrument. Then a cleaner began playing a short tune at the end of her shift. Within days passengers were arriving early to listen. One morning the music stopped halfway through a song. A train had been cancelled, and the cleaner wanted everyone to hear the alternative route. I still keep earplugs in my pocket, but I have yet to use them.
0|What worried the writer initially?|Missing announcements|Losing customers|Paying for repairs|Delaying trains
1|Where did the writer work?|At a station newsstand|In a concert hall|At a music school|On a train
3|Who began the informal performances?|A cleaner|A passenger|The writer|A driver
6|Why did the performance pause?|To let people hear travel advice|To change players|To sell tickets|To end a shift
7|What does the final sentence suggest?|The noise proved less troubling than expected|The writer disliked all music|The piano was removed|The station banned earplugs`,
`A seed library lends something that borrowers cannot return in its original form. Members take a packet in spring, grow the plants and bring back seeds from their harvest. If a crop fails, no debt is recorded. The real cost of a failed crop, says coordinator Rosa, is losing the chance to learn why it failed. She asks growers to keep notes on rainfall and soil. Last year these notes explained why a bean variety that did well near the river struggled on the hill. This year the packets carry planting advice written by borrowers.
1|How do members replace what they borrow?|With seeds from new plants|With money|With unused packets only|With farming tools
2|What happens after a crop failure?|No repayment is required|Membership ends|A fee is charged|The river plot is closed
3|What does Rosa value most after failure?|Understanding its cause|Calculating a fine|Finding new members|Buying more beans
4|What information do growers collect?|Growing conditions|Retail prices|Cooking times|Packet sizes
6|How are previous experiences shared?|Through advice on packets|Through radio lessons|At annual exams|In a price list`,
`A map of the sea floor once depended on ships travelling in straight lines for weeks. Now some fishing boats record depth while their crews work. A research team removes the names of the boats before combining their records. Otherwise, a public map might reveal valuable fishing grounds to competitors. The resulting chart is detailed around busy ports but nearly blank in waters that crews avoid. A blank patch therefore tells a sailor more about human activity than about the safety of the water below.
1|What is new about the data collection?|It accompanies routine fishing|It takes place only on land|It needs no boats|It measures air temperature
2|What is deleted before records are combined?|Boat names|Depth figures|Port locations|Dates of storms
3|Why protect the crews’ information?|To avoid giving rivals an advantage|To reduce fuel use|To conceal dangerous waves|To shorten voyages
4|Where is coverage strongest?|Near busy ports|In avoided waters|On beaches|At the deepest point
5|What can a blank patch indicate?|Few crews visited it|It is safe to cross|There are no fish|The water is shallow`,
`At the repair café, visitors sit beside a volunteer rather than leave their broken appliances at a counter. The rule was unpopular at first. Some visitors thought they were being asked to do unpaid work. Then a retired nurse brought in a lamp and watched as a loose wire was found. A month later she returned with a neighbour whose lamp had the same fault. This time the nurse explained each step while a volunteer checked the work. The organiser now counts a visit as successful even if the owner takes home a broken machine but knows which part to order.
0|What are visitors expected to do?|Stay during the repair|Pay in advance|Bring a neighbour|Leave the item overnight
2|What bothered some visitors?|They felt used as free labour|The room was small|Tools were expensive|Repairs were too quick
3|What was wrong with the first lamp?|A wire was loose|The bulb was missing|The switch was wet|The base was cracked
5|How did the nurse’s role change?|She began guiding someone else|She became a paying client|She opened a shop|She stopped attending
6|What counts as success for the organiser?|Learning how to proceed|Selling a new appliance|Finishing every repair|Reducing the visitor count`,
`Two streets received identical rows of young trees. Five years later, photographs showed a continuous strip of shade on one street and isolated patches on the other. The city first blamed the difference on soil quality. Yet soil tests found little to distinguish the sites. Delivery vans regularly parked under the smaller trees, pressing down the earth around their roots. When barriers were installed, the trees began to recover, although that summer was also unusually wet. The city will now compare protected and unprotected trees on the same street before extending the barriers citywide.
1|What differed after five years?|The extent of shade|The initial number of rows|The age at planting|The camera model
3|What happened to the first explanation?|It received little support|It was proven beyond doubt|It became a law|It was never examined
4|How might vans have affected the trees?|By packing down soil|By blocking rainfall entirely|By carrying disease|By removing branches
5|Why mention the wet summer?|It offers another explanation for recovery|It proves the barriers failed|It explains the original planting|It prevented all deliveries
6|What is planned next?|A comparison within one street|Immediate expansion everywhere|Replacing every tree|Ending soil research`,
`Digital archives often invite volunteers to type old letters into searchable files. At one archive, a name that appeared to read Bell was entered that way by twelve people. A thirteenth volunteer read it as Belt. Under the usual voting rule, that version would have disappeared. But the volunteer also linked to a local directory listing a tailor named Belt at the address in the letter. Editors now keep minority readings when they come with supporting documents. The change slows publication, a price the editors consider reasonable given how often family searches begin with a single name.
0|What is the volunteers’ basic task?|Transcribing letters|Delivering mail|Designing search engines|Drawing family portraits
2|What was unusual about the thirteenth entry?|It ended the name with a different letter|It omitted the address|It translated the letter|It repeated the majority view
3|What does “that version” refer to?|Belt|Bell|The directory|The voting rule
4|What gave the alternative reading weight?|An address match in a directory|The number of votes|A faster computer|A photograph of the writer
6|How do editors view slower publication?|An acceptable cost for accuracy|A reason to stop accepting evidence|A way to earn money|An unexpected technical fault`,
`To test whether silence helps people remember directions, a team gave two groups the same recorded instructions. One group listened in a quiet room, the other beside a recording of traffic. On an immediate written test, the quiet group recalled more street names. A week later both groups walked the route in actual traffic. The difference vanished, partly because several walkers recognised landmarks they could not name. A navigation company interested in these results faces a choice. Should its next product help users repeat instructions, or help them arrive?
0|What was kept constant during listening?|The directions|The noise level|The group size by definition|The room location
2|What advantage appeared first?|Better recall of names in silence|Faster walking in traffic|More accurate maps|Better hearing after a week
3|How did the second test change the task?|People followed a real route|People wrote longer answers|People studied new instructions|People stayed indoors
4|Why could some walkers succeed without recalling names?|They recognised places|They called the researchers|They travelled in silence|They read street lists
6|What issue does the final question raise?|Choosing a meaningful measure of success|Setting the price of maps|Hiring more walkers|Eliminating all traffic`,
`A museum offered free admission on Wednesday evenings, hoping to reach people who had never entered its galleries. Ticket scans soon showed that Wednesday attendance had doubled. A closer look at anonymous membership codes revealed that many regular visitors had simply moved their usual Saturday trip to Wednesday. Nonmembers, however, left no such trail. In a small exit survey, several said they were visiting for the first time, but the survey ended before the last bus arrived with passengers from distant suburbs. The museum has decided to repeat the survey across the entire evening before drawing conclusions.
0|What was the museum hoping to achieve?|Attract first-time visitors|Reduce gallery space|Sell more bus tickets|Shorten opening hours
1|Which result was clearly established?|Wednesday attendance rose|Total unique visitors doubled|All members switched days|Weekend visits ended
2|Why might the scans exaggerate the programme’s reach?|Regulars changed their visiting day|The scanners were broken|Members paid twice|The galleries closed early
3|What does “no such trail” mean?|Comparable visit histories were unavailable|Nonmembers could not enter|Buses left no tracks|Survey forms were lost
5|Why extend the survey hours?|To include later arrivals|To interview only members|To avoid collecting new evidence|To count Saturday tickets`
]
export const readings=texts.map((raw,d)=>{
 const [txt,...lines]=raw.split('\n')
 const sentences=txt.split(/(?<=[.?]) /)
 return {id:'pilot-b-'+d,d,source:'original',txt,qs:lines.map((line,i)=>{
 const [n,q,...opts]=line.split('|')
 const key=[2,0,3,1,2,1,0,3][(d*3+i)%8]
 opts.splice(key,0,opts.shift())
 if(!sentences[n]||opts.length!==4)throw Error(q)
 return {anchor:sentences[n],q,key,opts}
 })}
})
