---
title: "航空订票系统-课程设计"
slug: "航空订票系统-课程设计"
permalink: "2024/05/23/航空订票系统-课程设计/"
date: "2024-05-23T13:54:15.000Z"
updated: "2024-05-24T00:40:51.918Z"
tags: ["代码","算法分析"]
categories: [["代码","算法分析"]]
published: true
---
# 航空订票系统设计图

![73559eda422f6df6e8ea04037a3c8a0.png](https://img2.imgtp.com/2024/05/24/8zsnOfeV.png)

# 航空订票Fly.Cpp

代码测试:  
主要算法实现

```c
#include"Fly.h"
#include"stdlib.h"

void usermenu()//用户菜单函数 
{
system("cls");
system("date/t");//给定日期
printf("\n\t-----------------------欢迎来到飞机订票系统-----------------------\n");
printf("\n\t\t\t*********************************\n");
printf("\n\t\t\t\t1.查询航班情况\n\t\t\t\t2.订票服务\n\t\t\t\t3.退票服务\n\t\t\t\t4.已购票信息查询\n\t\t\t\t5.退出系统\n\t\t\t\t");
printf("\n\t\t\t*********************************\n\t\t\t");
printf("输入您所要执行的功能(1-5)：");
}
void adminmenu()//管理员菜单函数
{
system("cls");
system("date/t");//给定日期
printf("\n\t-----------------欢迎来到航班票服务系统管理员界面-----------------\n");
printf("\n\t\t\t*********************************\n");
printf("\t\t\t\t1.录入航班信息\n\t\t\t\t2.查询航班情况\n\t\t\t\t3.查询用户购票信息\n\t\t\t\t4.修改航班信息\n\t\t\t\t5.删除航班信息\n\t\t\t\t6.退出系统\n\t\t\t\t");
printf("\n\t\t\t*********************************\n\t\t\t");
printf("输入您所要执行的功能(1-6)：");
}
void loginmenu()//用户登录菜单显示
{
system("cls");
printf("\n\t-----------------------登录-----------------------\n");
printf("\n\t\t*********************************\n");
printf("\n\t  （未注册的用户将自动以输入的用户名和密码注册）\n\n");
}
int loginin(AU* e)//登录
{
AU* a,* n,* m;
n = e;
m = e;
while (n->next != NULL)
{
n= n->next;
}//利用循环去找到尾结点
a = (AU*)malloc(sizeof(AU));//开辟一个新结点
if (a == NULL)
{
printf("\t\t登录出错！\n");
exit(0);
}
printf("\t\t请输入用户名：");
scanf_s("%s", a->data.appname,50);
while (m != NULL&&m->data.usernum<=n->data.usernum)
{
if (strcmp(a->data.appname,m->data.appname)==0)
{
printf("\t\t请输入密码：");
scanf_s("%s", a->data.appkey,50);
if (strcmp(a->data.appkey,m->data.appkey)==0)
{
printf("\n\t\t登陆成功！\n\n");
system("pause");
n->next = NULL;
free(a);
return m->data.usernum;
}
else
{
printf("\n\t\t密码错误，请重新登陆！\n\n");
system("pause");
return -1;
}
}
else
{
m = m->next;
}
}
printf("\t\t请输入密码：");
scanf_s("%s", a->data.appkey,50);
printf("\n\t\t注册成功，请重新登录！\n\n");
system("pause");
a->data.usernum = n->data.usernum + 1;
a->next = NULL;
n->next = a;
n = a;
saveuser(e);
return - 1;
}
void except_id(PN* p, PN* u)//录入列车号查重 
{
PN* q;
q = u;//用于存放服务端头结点
while (q != NULL)
{
if (p->data.flightID == q->data.flightID)//找到航班号相等的则提示服务端人员重新输入
{
printf("\t当前航班班次已存在,请重新输入：");
scanf_s("%d", &p->data.flightID);
except_id(p, u);
}
else
q = q->next;//不断往后迭代
}
}
void Judge_ticket(PN* u)//票数非负判断 
{
if (u->data.ticket < 0)
{
printf("\t票数输入有误，请重新输入： ");
scanf_s("%d", &u->data.ticket);
Judge_ticket(u);//输入错误再次调用提示
}
}
void Judge_money(PN* u)//票价非负判断 
{
if (u->data.money < 0)
{
printf("\t票价输入有误，请重新输入： ");
scanf_s("%d", &u->data.money);
Judge_money(u);//输入错误再次调用提示
}
}
void luru(PN* u)//文件信息录入 
{
PN* p, * q;
q = u;//用于存放服务端头结点
while (q->next != NULL)
{
q = q->next;
}//利用循环去找到尾结点
p = (PN*)malloc(sizeof(PN));//开辟一个新结点
system("cls");
printf("\n\t---------------------------------航班信息录入---------------------------------\n");
if (p == NULL)
{
printf("录入出错！");
exit(0);
}//p等于NULL则开辟空间失败
printf("\n\t1.请输入航班号：");//首先输入航班号，因为航班号是每个火车的专有属性
scanf_s("%d", &p->data.flightID);
except_id(p, u);//录入的航班号查重，防止列车号相同
printf("\t2.请输入起点站名称：");
scanf_s("%s", p->data.from,50);
printf("\t3.请输入终点站名称：");
scanf_s("%s", p->data.to,50);
printf("\t4.请输入飞机出发时间(时分格式为00:00)：");
scanf_s("%s", p->data.stime,16);
printf("\t5.请输入飞机到达时间(时分格式为00:00)：");
scanf_s("%s", p->data.rtime,16);
printf("\t6.请输入票价：");
scanf_s("%d", &p->data.money);
Judge_money(p);//输入的票价要判断，防止输入操作出现错误
printf("\t7.请输入票数：");
scanf_s("%d", &p->data.ticket);
Judge_ticket(p);//输入的票数要判断，防止输入操作出现错误
p->next = NULL;//最后把next置为空
q->next = p;//把新开辟的结点链接到尾结点上
q = p;//最后更新一下尾节点位置
printf("\t录入成功！\t\n");
savetrain(u);
system("pause");
}
void orderTicket(PN* s, UN* u,int log)//订票服务 
{
PN* p;//用来存放服务端头结点
UN* q;//定义用户端结点
int n;
p = s;
int t_id;//保存需要输入的航班号
system("cls");
printf("\n\t---------------------------------飞机票订单填写---------------------------------\n");
printf("\t请输入您需要预订的航班号：");
scanf_s("%d", &t_id);//首先输入航班号
while (p != NULL && p->data.flightID != t_id)//循环终止条件为找到航班号相同的飞机或者走到尾节点
{
p = p->next;//不断循环迭代
}
if (p == NULL)//当为空结束上面循环时，说明在录入的文件中没有该航班
{
printf("\t**暂无相关票可预订!**\n");
}
else//没有为空结束时，说明找到了符合预定的航班号
{
if (p->data.ticket <= 0)//如果该航班票数不足，那么提示用户已售空
{
printf("\t**该航班车票已经售空**\n");
}
else
{
q = u;
while (q->next != NULL)
{
q = q->next;
}//把录入的用户链接到尾结点上
UN* r = (UN*)malloc(sizeof(UN));
printf("\n\t#####请按提示输入您的个人信息#####\n");
printf("\t请输入您的姓名：");
scanf_s("%s", r->data.name,50);
printf("\t请输入您的身份证号码：");
scanf_s("%s", r->data.id,50);
printf("\t请输入您的手机号码：");
scanf_s("%s", r->data.tele,50);
printf("\t飞机票配送地址（无需配送则填无）：");
scanf_s("%s", r->data.dlivery,200);
r->data.usernum = log;
r->data.trainId = t_id;
p->data.ticket = p->data.ticket - 1;//用户订票成功后需要将该航班总票数-1
srand((int)time(NULL));//利用时间戳的方式来指定随机数
n = rand() % 8999 + 1000;//用随机数的方式设计一个四位数的订单编号
r->data.order = n;
printf("\t订票成功，您已成功预订一张航班号为%d的车票,", r->data.trainId);
printf("订单编号为%d\n", r->data.order);
r->next = NULL;
q->next = r;
q = r;
}
}
savetrain(s);
saveticket(u);
system("pause");
}
void refundTicket(PN* s, UN* u)//退票服务
{
PN* p;
UN* r,* t;//定义用户端结点
char id[STR_LEN] = {0};//定义身份证号
int ord;//定义订单编号
p = s;//定义服务端头结点
r = u;//将r置为用户端的头结点
t = u;
int input_t_id;//定义购票时的航班号
system("cls");
printf("\n\t---------------------------------飞机票退票界面---------------------------------\n");
printf("\t请输入您需要退票的航班号：");
scanf_s("%d", &input_t_id);
printf("\t请输入您的身份证号：");
scanf_s("%s", id,50);
printf("\t请输入您的订单编号：");
scanf_s("%d", &ord);
//以上输入的身份证号订单编号，都是用户所独有专有的信息，不可能会重复
while (r != NULL)
{
if (strcmp(r->data.id, id) == 0 && input_t_id == r->data.trainId && ord == r->data.order)//注意身份证号要用strcmp函数去比较
{
printf("\t您当前的订票信息如下：\n");
printf("\t名字：%s\n", r->data.name);
printf("\t电话号码为：%s\n", r->data.tele);
printf("\t列车号码为:%d\n", r->data.trainId);
break;//找到完全匹配的用户时，把用户其余信息打印，然后跳出该循环
}
else
{
t = r;
r = r->next;//不断往后迭代
}
}
if (r == NULL)//当上述循环以NULL结束时，说明没有找到该用户的信息
{
printf("\t**查询不到您的订票信息**\n");
}
else//不是以空结束的循环，说明找到了用户的购票信息
{
while (p != NULL && p->data.flightID != input_t_id)
{
p = p->next;//利用该循环去迭代找出用户订购的航班
}
if (p == NULL)//如果以空结束循环说明没有该航班
{
printf("查询不到该机票信息\n");
}
else//找到对应的航班号后
{
p->data.ticket += 1;//将机票票数+1
if (r->next != NULL)
{
t->next = r->next;
}
else if (t == r)
{
t = t->next;
free(t);
}
else
{
t->next = NULL;
}
free(r);//将此退票用户结点free掉
printf("\t**退票成功，感谢使用!**\n");
savetrain(s);
saveticket(u);
}
}
system("pause");
}
void Info(PN* s)//航班信息显示 
{
printf("\t%5d", s->data.flightID);
printf("%8s", s->data.from);
printf("%8s", s->data.to);
printf("%10s", s->data.stime);
printf("%15s", s->data.rtime);
printf("%15d", s->data.money);
printf("%15d\n", s->data.ticket);
}
void search_t_id(PN* s)//按航班号查询 
{
int num;//定义航班号
PN* p;
p = s;//定义航班头结点
printf("请输入您需要查找的航班信息的航班号：");
scanf_s("%d", &num);
printf("\n\t\t\t\t******-----查询结果-----******\n");
printf("\t航班号\t发车站\t到达站\t发车时间\t到达时间\t票价(元)\t票数（张）\n");
while (p)
{
if (p->data.flightID == num)//航班号一样时跳出循环
{
Info(p);
break;
}
p = p->next;
}
if (p == NULL)
{
printf("\t\t未找到该航班号的信息!\n");
}
}
void search_t_from(PN* s)//按发车站查询 
{
PN* p;
char pstart[STR_LEN] = {0};//定义始发站
p = s->next;
int flag = 0;
printf("请输入您需要查找的航班信息的始发站：");
scanf_s("%s", &pstart,50);
printf("\n\t\t\t\t******-----查询结果-----******\n");
printf("\t航班号\t发车站\t到达站\t发车时间\t到达时间\t票价(元)\t票数（张）\n");
while (p)//p不为空时进入循环
{
if (strcmp(p->data.from, pstart) == 0)//发车站相等时进入该if语句
{
Info(p);
flag = 1;//找到发车站相等的飞机将flag置为1
if (p->next == NULL)//如果p->next等于NULL则跳出循环
break;
else
p = p->next;//next不为空则继续迭代
}
}
if (p == NULL || flag == 0)//为空时或者flag等于0时
{
printf("\t\t\t.......未找到该航班信息!\n");
}
}
void search_t_to(PN* s)//按终点站查询 
{
PN* p;
char preach[STR_LEN] = {0};//定义终点站
p = s->next;
int flag = 0;
printf("请输入您需要查找的航班信息的终点站：");
scanf_s("%s", &preach,50);
printf("\n\t\t\t\t******-----查询结果-----******\n");
printf("\t航班号\t发车站\t到达站\t发车时间\t到达时间\t票价(元)\t票数（张）\n");
while (p)
{
if (strcmp(p->data.to, preach) == 0)//终点站相等时进入if循环
{
Info(p);
flag = 1;//修改flag的值
}
if (p->next == NULL)
break;
else
p = p->next;
}
if (p == NULL || flag == 0)
{
printf("\t\t\t.......未找到该航班信息!\n");
}
}
void all_show(PN* s)//查询全部航班
{
PN* p;
p = s->next;
printf("\n\t\t\t\t******-----查询结果-----******\n");
if (p == NULL)
{
printf("\t\t\t.......未查询到任何航班信息！\n");
}
printf("\t航班号\t发车站\t到达站\t发车时间\t到达时间\t票价(元)\t票数（张）\n");
while (p != NULL)
{
Info(p);
p = p->next;
}
}
void searchticket(UN* u, int log)//已购票信息查询
{
UN* q;
int i = 0;
q = u;
system("cls");
printf("\n\t\t\t******-----查询结果-----******\n");
if (q == NULL)
{
printf("\t\t\t未查询到任何用户购票信息！\n");
}
else
{
printf("您的购票信息如下：\n\n");
printf("航班号\t姓名\t\t  身份证号\t   电话号码\t     订单编号\t\t\t\t\t    飞机票配送地址\n");
while (q != NULL)
{
if (q->data.usernum == log)
{
printf("%5d", q->data.trainId);
printf("%8s", q->data.name);
printf("%21s", q->data.id);
printf("%17s", q->data.tele);
printf("%18d", q->data.order);
printf("%50s\n", q->data.dlivery);
i++;
}
q = q->next;
}
}
if (i == 0) {
printf("\n\t\t\t未查询到任何用户购票信息！\n");
}
printf("\n");
system("pause");
}
void allp_show(PN* s, UN* u)//查询用户购票信息
{
UN* r;
r = u->next;
system("cls");
printf("\n\t\t\t******-----查询结果-----******\n");
if (r == NULL)
{
printf("\t\t\t未查询到任何用户购票信息！");
}
else
{
printf("航班号\t姓名\t\t  身份证号\t   电话号码\t     订单编号\t\t\t\t\t    飞机票配送地址\n");
while (r != NULL)
{
printf("%5d", r->data.trainId);
printf("%8s", r->data.name);
printf("%21s", r->data.id);
printf("%17s", r->data.tele);
printf("%18d", r->data.order);
printf("%50s\n", r->data.dlivery);
r = r->next;
}
}
system("pause");
}
void search(PN* s)//航班信息查找 
{
int num;//定义查询方式
system("cls");
printf("\n\t---------------------------------航班信息查询---------------------------------\n");
printf("\t1.按航班号查询\n\t2.按始发站查询\n\t3.按终点站查询\n\t4.查询所有航班信息\n\n");
printf("\t请输入您的查询方式：");
scanf_s("%d", &num);
printf("\n\t---------------------------------————————-----------------------------\n");
if (num == 1)
search_t_id(s);
else if (num == 2)
search_t_from(s);
else if (num == 3)
search_t_to(s);
else if (num == 4)
all_show(s);
else
printf("\t\t输入错误！！\n");
system("pause");
}
void except_update_id(PN* s)//修改航班号查重 
{
PN* q;
q = s->next;
while (q)
{
if (s->data.flightID == q->data.flightID)
{
printf("\t当前航班班次已存在,请重新输入：");
scanf_s("%d", &s->data.flightID);
except_update_id(s);
}
else
q = q->next;
}
}
void updateInfo(PN* s)//航班信息修改 
{
system("cls");
int num;//定义需要修改的航班号
int n;//定义需要修改的信息
PN* p;
p = s->next;
if (p == NULL)
{
printf("\t**暂时没有可以修改的航班信息**\n");
}
else
{
printf("\t请输入需要修改航班信息的航班号：");
scanf_s("%d", &num);
while (p->data.flightID != num)
{
p = p->next;
if (p == NULL)
{
printf("\t找不到该航班信息\n");
break;
}
}
if (p!=NULL)
{
printf("\n\t---------------------------------列车信息修改---------------------------------\n");
printf("\t1.航班号\n\t2.起始站\n\t3.终点站\n\t4.出发时间\n\t5.到达时间\n\t6.票价\n\t7.票数\n");
printf("\t---------------------------------——————---------------------------------\n");
printf("\t请输入您要修改的信息编号：");
scanf_s("%d", &n);
switch (n)
{
case 1:
printf("\t请输入变更后的航班号:");
scanf_s("%d", &p->data.flightID);
except_update_id(p);//航班号查重
break;
case 2:
printf("\t请输入变更后的起始站:");
scanf_s("%s", &p->data.from,50);
break;
case 3:
printf("\t请输入变更后的终点站:");
scanf_s("%s", &p->data.to,50);
break;
case 4:
printf("\t请输入变更后的出发时间(时分格式为00:00)：");
scanf_s("%s", &p->data.stime,16);
break;
case 5:
printf("\t请输入变更后的到达时间(时分格式为00:00)：");
scanf_s("%s", &p->data.rtime,16);
break;
case 6:
printf("\t请输入变更后的票价：");
scanf_s("%d", &p->data.money);
Judge_money(p);//票价判负
break;
case 7:
printf("\t请输入变更后的票数：");
scanf_s("%d", &p->data.ticket);
Judge_ticket(p);//票数判负
break;
default:
printf("\t输入错误！\n");
}
if (n >= 1 && n <= 7)//如果n输入合法则修改成功
{
printf("\t**修改成功**\n");
savetrain(s);
}
}
}
system("pause");
}
void deletetrain(PN* s)//航班信息删除
{
int num,i;
PN* p,* q;
p = s;
q = s;
if (p == NULL)
{
printf("\t**暂时没有可以删除的航班信息**\n");
}
else
{
system("cls");
printf("\n\t---------------------------------航班信息删除---------------------------------\n");
printf("\t请输入需要删除航班信息的航班号：");
scanf_s("%d", &num);
while (1)
{
if (num == p->data.flightID)
{
break;
}
else if (p ->next== NULL)
{
printf("\t未找到想要删除的航班信息！\n");
system("pause");
return;
}
q = p;
p = p->next;
}
printf("\n\t\t\t******-----航班信息-----******\n");
printf("\t航班号\t发车站\t到达站\t发车时间\t到达时间\t票价(元)\t票数（张）\n");
Info(p);
printf("\t是否确定删除？\n");
printf("\t1.删除\t2.保留\n");
printf("\t请确定对应选项：");
scanf_s("%d", &i);
if (i == 1)
{
if (p->next != NULL)
{
q->next = p->next;
}
else if (q == p)
{
q = q->next;
free(q);
}
else
{
q->next = NULL;
}
free(p);
printf("\t删除成功！\n");
}
else
{
printf("\t航班信息保留成功！\n");
}
}
system("pause");
}
void loadtrain(PN* s)//航班数据载入程序
{
PN* r = (PN*)malloc(sizeof(PN));
if (!r)
{
printf("\n\t\t\t********航班数据导入失败！*********\n");
}
FILE* fp;
s->next = NULL;
r = s;
if ((fp = fopen("plane.txt", "rb+")) == NULL)
{
printf("\n\t\t\t********航班数据导入失败！*********\n");
}
else
{
while (!feof(fp))
{
PN* p = (PN*)malloc(sizeof(PN));
fscanf(fp, "%d %s %s %s %s %d %d\n",&p->data.flightID, p->data.from, p->data.to, p->data.stime, p->data.rtime, &p->data.money, &p->data.ticket);
p->next = NULL;
r->next = p;
r = p;
}
printf("\n\t\t\t========航班数据导入成功！=========\n");
}
fclose(fp);
}
void loaduser(AU* e)//用户数据载入程序
{
AU* r = (AU*)malloc(sizeof(AU));
if (!r)
{
printf("\n\t\t\t********用户数据导入失败！*********\n");
}
FILE* fp;
e->next = NULL;
r = e;
if ((fp = fopen("userapp.txt", "rb+")) == NULL)
{
printf("\n\t\t\t********用户数据导入失败！*********\n");
}
else
{
printf("\n\t\t\t========用户数据导入成功！=========\n");
while (!feof(fp))
{
AU* p = (AU*)malloc(sizeof(AU));
fscanf(fp, "%s %s %d\n", p->data.appname, p->data.appkey, &p->data.usernum);
p->next = NULL;
r->next = p;
r = p;
}
}
fclose(fp);
}
void loadticket(UN* u)//购票数据载入程序
{
UN* r;
FILE* fp;
u->next = NULL;
r = u;
if ((fp = fopen("userticket.txt", "rb+")) == NULL)
{
printf("\n\t\t\t********购票数据导入失败！*********\n");
}
else
{
printf("\n\t\t\t========购票数据导入成功！=========\n");
while (!feof(fp))
{
UN* p = (UN*)malloc(sizeof(UN));
fscanf(fp, "%s %s %s %d %d %d %s\n",  p->data.name, p->data.id, p->data.tele, &p->data.trainId, &p->data.order, &p->data.usernum,p->data.dlivery);
p->next = NULL;
r->next = p;
r = p;
}
}
fclose(fp);
}
void savetrain(PN* s)//保存航班数据
{
PN* p;
FILE* fp;
p = s->next;
if ((fp = fopen("plane.txt", "wb")) == NULL)
{
printf("\t********航班数据保存失败！*********\n");
exit(0);
}
else
printf("\t========航班数据保存成功！=========\n");
while (p)//p不为空时继续写入到文件
{
char arr[1024] = { 0 };
sprintf(arr, "%d %s %s %s %s %d %d\n", p->data.flightID, p->data.from, p->data.to, p->data.stime, p->data.rtime, p->data.money, p->data.ticket);
fwrite(arr, 1, strlen(arr), fp);//二进制的形式写入到文件中
p = p->next;
}
fclose(fp);
}
void saveuser(AU* e)//保存用户数据
{
AU* p;
FILE* fp;
p = e->next;
if ((fp = fopen("userapp.txt", "wb")) == NULL)
{
printf("\t********用户数据保存失败！*********\n");
exit(0);
}
else
printf("\t========用户数据保存成功！=========\n");
while (p)//p不为空时继续写入到文件
{
char arr[1024] = { 0 };
sprintf(arr, "%s %s %d\n", p->data.appname, p->data.appkey, p->data.usernum);
fwrite(arr, 1, strlen(arr), fp);//二进制的形式写入到文件中
p = p->next;
}
fclose(fp);
}
void saveticket(UN* u)//保存购票数据
{
UN* p;
FILE* fp;
p = u->next;
if ((fp = fopen("userticket.txt", "wb")) == NULL)
{
printf("\t********购票数据保存失败！*********\n");
exit(0);
}
else
printf("\t========购票数据保存成功！=========\n");
while (p)//p不为空时继续写入到文件
{
char arr[1024] = { 0 };
sprintf(arr, "%s %s %s %d %d %d %s\n", p->data.name, p->data.id, p->data.tele, p->data.trainId, p->data.order, p->data.usernum,p->data.dlivery);
fwrite(arr, 1, strlen(arr), fp);//二进制的形式写入到文件中
p = p->next;
}
fclose(fp);
}
```

##函数设计  
\*\*\* 1~13 \*\*\*

> 1.loadtrain()：加载航班信息，从文件中读取航班数据并存储在链表中。  
> 2.loadticket()：加载购票信息，从文件中读取购票数据并存储在链表中。  
> 3.loaduser()：加载用户信息，从文件中读取用户数据并存储在链表中。  
> 4.savetrain()：保存航班信息，将链表中的航班数据写入文件。  
> 5.saveticket()：保存购票信息，将链表中的购票数据写入文件。  
> 6.saveuser()：保存用户信息，将链表中的用户数据写入文件。  
> 7.luru()：录入航班信息，提示用户输入航班信息并添加到链表中。  
> 8.search()：查询航班信息，根据用户输入的条件显示匹配的航班信息。  
> 9.orderTicket()：订票服务，用户选择航班并输入订票信息，程序处理订票并更新航班票数。  
> 10.refundTicket()：退票服务，用户输入退票信息，程序处理退票并更新航班票数。  
> 11.searchticket()：查看已购票信息，显示用户已购票的信息。  
> 12.updateInfo()：修改航班信息，用户输入修改信息，程序更新链表中的航班信息。  
> 13.deletetrain()：删除航班信息，用户输入删除条件，程序删除匹配的航班信息。

# 航空订票test.Cpp

主函数部分：

```c
int main()
{
PN* s;//定义服务端server
int m,n,log=-1;
UN* u;//定义用户端user
AU* e;
s = (PN*)malloc(sizeof(PN));
u = (UN*)malloc(sizeof(UN));
e = (AU*)malloc(sizeof(AU));//各开辟好一个头结点，不存储有效数据
s->next = NULL;
u->next = NULL;
e->next = NULL;//next置为NULL
loadtrain(s);
loadticket(u);
loaduser(e);
system("color F9");//设置默认控制台前景和背景颜色,可以根据自己喜欢的颜色修改

m=sysmenu();
if (m == 1)
{
while (log == -1)
{
loginmenu();
log = loginin(e);
}
while (1)
{
usermenu();
scanf_s("%d", &n);
switch (n)
{
case 1:
search(s); break;
case 2:
orderTicket(s, u,log); break;
case 3:
refundTicket(s, u); break;
case 4:
searchticket(u,log); break;
case 5:

exit(0); break;
default:
continue;//输入错误用continue跳出本次循环
}
}
}
else if (m==2)
{
system("cls");
int i;
char key[6] = "88888",key1[6] = "";
printf("\t请输入管理员密钥（共5次错误机会）：");
for (i = 1; ;)
{
scanf_s("%s", key1,6);
if (strcmp(key, key1) != 0)
{
i++;
if (i > 5)
{
printf("\t密钥错误次数过多，程序自动结束");
exit(0);
}
printf("\t输入错误，请重新输入：");
}
else
{
printf("\t密钥验证成功！\n");
system("pause");
break;
}
}
while (1)
{
adminmenu();
scanf_s("%d", &n);
switch (n)
{
case 1:
luru(s); break;
case 2:
search(s); break;
case 3:
allp_show(s, u); break;
case 4:
updateInfo(s); break;
case 5:
deletetrain(s); break;
case 6:
exit(0); break;
default:
continue;//输入错误用continue跳出本次循环
}
}
}
if (m == 3)
exit(0);
return 0;
}







```

#函数头文件声明部分

```c
#pragma once
#include"stdio.h"
#include"conio.h"//调用控制台输入输出函数头文件
#include"string.h"
#include"time.h"
#include"stdlib.h"
#define STR_LEN  50//字符串长度

typedef struct plane
{
int flightID; //航班号
char from[STR_LEN]; //车票起点
char to[STR_LEN]; //车票终点
char stime[16];//出发时间
char rtime[16];//到达时间
int money; //票价
int ticket;//票数
}Plane;
typedef struct appuser
{
char appname[STR_LEN];//用户名
char appkey[STR_LEN];//密码
int usernum;//用户编号
}Userapp;
typedef struct userticket
{
char name[STR_LEN];//姓名 
char id[STR_LEN];//身份证号 
char tele[STR_LEN];//用户电话 
int trainId;//用户所购的列车号 
int order;//订单编号
int usernum;//用户编号
char dlivery[200];//车票配送地址
}Userticket;
typedef struct PlaneNode  //定义航班节点 
{
Plane data;
struct PlaneNode* next;
}PN;
typedef struct UserNode//定义购票信息链表 
{
Userticket data;
struct UserNode* next;
}UN;
typedef struct AppUserNode  //定义用户信息链表
{
Userapp data;
struct AppUserNode* next;
}AU;

void usermenu();//用户菜单显示
void adminmenu();//管理员菜单显示
void loginmenu();//用户登录菜单显示
int loginin(AU* e);//登录
void orderTicket(PN* s, UN* u,int log);//订票服务 
void refundTicket(PN* s, UN* u);//退票服务
void searchticket(UN* u,int log);//已购票信息查询
void search(PN* s);//列车信息查找 
void search_t_id(PN* s);//按列车号查询 
void search_t_from(PN* s);//按发车站查询 
void search_t_to(PN* s);//按终点站查询 
void updateInfo(PN* s);//列车信息修改  
void except_id(PN* s, PN* l);//列车号录入查重 
void except_update_id(PN* s);//修改列车号查重 
void Judge_ticket(PN* s);//票数非负判断 
void Judge_money(PN* s);//票价非负判断 
void all_show(PN* s);//查询全部列车
void allp_show(PN* s, UN* u);//查询用户购票信息
void Info(PN* s);//列车信息显示 
void luru(PN* s);//列车信息录入 
void deletetrain(PN* s);//列车信息删除
void loadtrain(PN* s);//列车数据载入程序
void loaduser(AU* e);//用户数据载入程序
void loadticket(UN* u);//购票数据载入程序
void savetrain(PN* s);//保存列车数据
void saveuser(AU* e);//保存用户数据
void saveticket(UN* u);//保存购票数据
```
