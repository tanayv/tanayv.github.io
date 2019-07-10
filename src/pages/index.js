import React from 'react'
import { graphql } from 'gatsby';
import Layout from '../components/layout'
import Bio from '../components/bio/bio';
import CardGrid from '../components/card/card-grid';
import Paddy from "../components/paddy";
import RowDisplay from '../components/RowDisplay';

import "./../style.css";


import { hackathons } from "../content/hackathons";

const IndexPage = ({data}) => {
  const {edges: posts} = data.allMarkdownRemark;
  
  return(
  <Layout>
    <div>
      <Paddy name="bio">
        <Bio/>
      </Paddy>
      <Paddy title={`Work`}>
        <CardGrid posts={posts}></CardGrid>
      </Paddy>
      <Paddy title={`From the blog`}></Paddy>
      <Paddy title={`Hackathon Projects`}>
        <RowDisplay data={hackathons}/>
      </Paddy>
      <Paddy title={`Music`}></Paddy>
    </div>
  </Layout>
  )
}

export const query = graphql`
  query IndexQuery {
    allMarkdownRemark
    (
      sort:{ fields: [frontmatter___index] }
    )
    {
      totalCount
      edges {
        node {
          id
          frontmatter {
            title
            date(formatString: "MMMM DD, YYYY")
            path
            skillset
            synopsis
            magikarp
          }
        }
      }
    }
  }
`;


export default IndexPage
