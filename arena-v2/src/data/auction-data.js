// The existing auction dataset is exposed to the shared auction engine.
// This is the current 31-player sample from the original app, not the planned 700–800 player register.
const TEAMS = [
  {id:"CSK",name:"Chennai Super Kings",purse:28.05,slots:6,overseas:2},
  {id:"DC",name:"Delhi Capitals",purse:39.50,slots:9,overseas:4},
  {id:"GT",name:"Gujarat Titans",purse:8.75,slots:3,overseas:2},
  {id:"KKR",name:"Kolkata Knight Riders",purse:41.65,slots:8,overseas:3},
  {id:"LSG",name:"Lucknow Super Giants",purse:47.45,slots:7,overseas:3},
  {id:"MI",name:"Mumbai Indians",purse:30.25,slots:9,overseas:2},
  {id:"PBKS",name:"Punjab Kings",purse:18.60,slots:6,overseas:2},
  {id:"RCB",name:"Royal Challengers Bengaluru",purse:14.15,slots:5,overseas:1},
  {id:"RR",name:"Rajasthan Royals",purse:27.05,slots:6,overseas:3},
  {id:"SRH",name:"Sunrisers Hyderabad",purse:40.15,slots:7,overseas:3}
];
const rows = [
["Bevon Jacobs","New Zealand","BATTER","BA1",2],["Daryl Mitchell","New Zealand","BATTER","BA1",2],
["Jake Fraser-McGurk","Australia","BATTER","BA1",2],["Karun Nair","India","BATTER","BA1",.75],
["Pathum Nissanka","Sri Lanka","BATTER","BA1",.75],["Shimron Hetmyer","West Indies","BATTER","BA1",2],
["Sineth Jayawardena","Sri Lanka","BATTER","BA1",.75],["Ben Stokes","England","ALL-ROUNDER","AL1",2],
["Deepak Hooda","India","ALL-ROUNDER","AL1",.75],["Dian Forrester","South Africa","ALL-ROUNDER","AL1",.75],
["Duan Jansen","South Africa","ALL-ROUNDER","AL1",1],["Nathan Smith","New Zealand","ALL-ROUNDER","AL1",1],
["Rachin Ravindra","New Zealand","ALL-ROUNDER","AL1",2],["Shamar Springer","West Indies","ALL-ROUNDER","AL1",.75],
["Wanindu Hasaranga","Sri Lanka","ALL-ROUNDER","AL1",2],["Connor Esterhuizen","South Africa","WICKETKEEPER","WK1",.75],
["Kusal Mendis","Sri Lanka","WICKETKEEPER","WK1",1],["Rahul Tripathi","India","WICKETKEEPER","WK1",.75],
["Shai Hope","West Indies","WICKETKEEPER","WK1",2],["Akash Deep","India","BOWLER","FA1",1],
["Anrich Nortje","South Africa","BOWLER","FA1",2],["Avesh Khan","India","BOWLER","FA1",2],
["Deepak Chahar","India","BOWLER","FA1",2],["Jaydev Unadkat","India","BOWLER","FA1",1],
["Matheesha Pathirana","Sri Lanka","BOWLER","FA1",2],["Trent Boult","New Zealand","BOWLER","FA1",2],
["Tushar Deshpande","India","BOWLER","FA1",1],["Allah Mohammad Ghazanfar","Afghanistan","BOWLER","SP1",1.5],
["Arab Gul","Afghanistan","BOWLER","SP1",.75],["Maheesh Theekshana","Sri Lanka","BOWLER","SP1",1],
["Mujeeb Ur Rahman","Afghanistan","BOWLER","SP1",2]
];
const lastTeam = {"Karun Nair":"DC","Pathum Nissanka":"DC","Shimron Hetmyer":"RR","Dian Forrester":"CSK","Rachin Ravindra":"KKR","Wanindu Hasaranga":"LSG","Connor Esterhuizen":"GT","Rahul Tripathi":"KKR","Akash Deep":"KKR","Anrich Nortje":"LSG","Avesh Khan":"LSG","Deepak Chahar":"MI","Jaydev Unadkat":"SRH","Matheesha Pathirana":"KKR","Trent Boult":"MI","Tushar Deshpande":"RR","Allah Mohammad Ghazanfar":"MI"};
const PLAYERS = rows.map((r,i)=>({id:i+1,name:r[0],country:r[1],role:r[2],set:r[3],base:r[4],status:"Capped",testCaps:0,odiCaps:0,t20Caps:0,iplMatches:0,lastIplTeam:lastTeam[r[0]]||"—",image:r[0]==="Daryl Mitchell"?"https://static.cricbuzz.com/a/img/v1/i1/c845511/daryl-mitchell.jpg?d=low&p=gthumb":""}));
const DHONI = {id:9001,name:"MS Dhoni",country:"India",role:"WICKETKEEPER",set:"LEGEND",base:2,status:"Retired legend",testCaps:90,odiCaps:350,t20Caps:98,iplMatches:278,lastIplTeam:"CSK",image:""};
export const AUCTION_DATA = {PLAYERS,DHONI,TEAMS};
