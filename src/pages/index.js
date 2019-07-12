import React from 'react'
import Layout from '../components/layout'
import Paddy from "../components/Paddy";
import CardFlex from '../components/CardFlex';

import "./../style.css";

import { longforms } from "../data/longforms";
import { hackathons } from "../data/hackathons";
import { blog } from "./../data/blog";

const IndexPage = () => {
  console.log(longforms);
  return(
  <Layout>
    <div>
      <Paddy name="bio">
          <h1>Tanay Vardhan</h1>
          <p>
          Hello, I'm a frontend engineer, studying at the <a href="https://illinois.edu">University of Illinois at Urbana-Champaign</a>. I'm passionate about building web applications to visualize data, automate tedious tasks for users, and solve problems across varied disciplines. While building applications, I like paying attention to user experience and adopting a product-centric approach. This past summer, I interned with the Digital Solutions team at <a href="https://amadeus.com/en">Amadeus</a>. Currently, I'm working on <a href="https://www.turkbox.io">Turkbox</a>.
          </p>
      </Paddy>
      <Paddy title={`Work`}>
        <CardFlex data={longforms}/>
      </Paddy>
      <Paddy title={`From the blog`}>
        <CardFlex openLinksInNewTab={true} data={blog}/>
      </Paddy>
      <Paddy title={`Hackathon Projects`}>
        <CardFlex openLinksInNewTab={true} data={hackathons}/>
      </Paddy>
    </div>
  </Layout>
  )
}

export default IndexPage
