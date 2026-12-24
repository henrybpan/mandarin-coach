// Starter deck: classic HSK 1 vocabulary (150 words). Pinyin is generated with pinyin-pro.
import { toPinyin } from "./pinyin";

const RAW = `爱|to love
八|eight
爸爸|dad
杯子|cup
北京|Beijing
本|measure word for books
不|not, no
不客气|you're welcome
菜|dish; vegetable
茶|tea
吃|to eat
出租车|taxi
打电话|to make a phone call
大|big
的|possessive particle
点|o'clock; a little
电脑|computer
电视|television
电影|movie
东西|thing, stuff
都|all, both
读|to read aloud
对不起|sorry
多|many, much
多少|how many, how much
儿子|son
二|two
饭店|restaurant; hotel
飞机|airplane
分钟|minute
高兴|happy, glad
个|general measure word
工作|work, job
狗|dog
汉语|Chinese language
好|good
号|day of the month; number
喝|to drink
和|and
很|very
后面|behind
回|to return
会|can, know how to
几|how many (small number)
家|home, family
叫|to be called
今天|today
九|nine
开|to open; to drive
看|to look, to watch
看见|to see
块|piece; yuan (money)
来|to come
老师|teacher
了|completed-action particle
冷|cold
里|inside
六|six
妈妈|mom
吗|question particle
买|to buy
猫|cat
没关系|it doesn't matter
没有|not have; did not
米饭|cooked rice
名字|name
明天|tomorrow
哪|which
哪儿|where
那|that
呢|particle (and you?)
能|can, be able to
你|you
年|year
女儿|daughter
朋友|friend
漂亮|pretty
苹果|apple
七|seven
前面|in front
钱|money
请|please; to invite
去|to go
热|hot
人|person
认识|to know (a person)
三|three
商店|shop
上|up, on; previous
上午|morning
少|few, little
谁|who
什么|what
十|ten
时候|time, moment
是|to be
书|book
水|water
水果|fruit
睡觉|to sleep
说|to speak, to say
四|four
岁|years old
他|he
她|she
太|too, extremely
天气|weather
听|to listen
同学|classmate
喂|hello (on the phone)
我|I, me
我们|we, us
五|five
喜欢|to like
下|down; next
下午|afternoon
下雨|to rain
先生|Mr.; sir
现在|now
想|to want; to think
小|small
小姐|Miss; young lady
些|some
写|to write
谢谢|thank you
星期|week
学生|student
学习|to study
学校|school
一|one
衣服|clothes
医生|doctor
医院|hospital
椅子|chair
有|to have
月|month; moon
在|at, in; to be at
再见|goodbye
怎么|how
怎么样|how about; how is it
这|this
中国|China
中午|noon
住|to live, to stay
桌子|table, desk
字|character, word
昨天|yesterday
坐|to sit; to take (a vehicle)
做|to do, to make
奶奶|grandma (father's mother)
爷爷|grandpa (father's father)
姥姥|grandma (mother's mother)
姥爷|grandpa (mother's father)
哥哥|older brother
姐姐|older sister
弟弟|younger brother
妹妹|younger sister`;

export const HSK1 = RAW.split("\n").map((line) => {
  const [hanzi, english] = line.split("|");
  return { hanzi, english, pinyin: toPinyin(hanzi) };
});
